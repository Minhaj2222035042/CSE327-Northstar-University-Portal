const { createHash, randomUUID } = require("node:crypto");
const rooms = require("./classrooms");
const router = require("express").Router();
const db = require("./config/db");
const { requireSession } = require("./authRoutes");
const { loadPortal, query } = require("./portalData");
const { portalSchema } = require("./portalSchema");
const { conflictingSection, missingPrerequisites } = require("./enrollmentRules");
const { gradePoints } = require("./academicSummary");

const allowedGrades = new Set(Object.keys(gradePoints));
const allowedMarks = new Set(["Present", "Late", "Absent"]);

function requireCondition(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

function text(value, max, label, optional = false) {
  requireCondition(typeof value === "string" && value.trim().length <= max && (optional || value.trim()),
    `Enter a valid ${label}.`);
  return value.trim();
}

function authorize(user, role, targetId = user.id) {
  requireCondition(user.role === "Admin" || (user.role === role && user.id === targetId), "Permission denied.", 403);
}

async function transaction(work, readOnly = false) {
  const connection = await db.getConnection();
  try {
    if (readOnly) {
      await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      await connection.query("START TRANSACTION READ ONLY");
    } else {
      await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await connection.beginTransaction();
    }
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") error = Object.assign(new Error("That record already exists."), { status: 409 });
    throw error;
  } finally {
    connection.release();
  }
}

async function audit(connection, user, { action, type, id, sectionId = null, previousValue, newValue, note = "" }) {
  await query(connection, `
    INSERT INTO activity_history (source, actor_id, actor_name, section_id, activity_type,
      change_details, activity_timestamp, target_type, target_id)
    VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
    [user.role, user.id, user.name, sectionId, action, JSON.stringify({ previousValue, newValue, note }), type, id]);
}

async function sectionForUpdate(connection, id) {
  const [section] = await query(connection, "SELECT * FROM sections WHERE section_id = ? FOR UPDATE", [id]);
  requireCondition(section, "Section not found.", 404);
  return section;
}

async function academicState(connection, id) {
  const [record] = await query(connection, `
    SELECT EXISTS(SELECT 1 FROM attendance_sessions WHERE section_id = ?) AS attendance,
           EXISTS(SELECT 1 FROM draft_grades WHERE section_id = ?) AS draft,
           EXISTS(SELECT 1 FROM published_grades WHERE section_id = ?) AS published`, [id, id, id]);
  return record;
}

async function activeRoster(connection, id, enrollmentDrops) {
  const active = enrollmentDrops ? " AND dropped_at IS NULL" : "";
  return query(connection, `SELECT student_id FROM enrollments WHERE section_id = ?${active} ORDER BY student_id`, [id]);
}

function mutation(handler) {
  return async (req, res) => {
    const result = await transaction(connection => handler(connection, req));
    res.json({ success: true, ...result });
  };
}

router.get("/sections", requireSession, async (req, res) => {
  requireCondition(req.user.role !== "Student", "Permission denied.", 403);
  const schema = await portalSchema(db);
  const count = schema.enrollmentDrops
    ? "(SELECT COUNT(*) FROM enrollments e WHERE e.section_id = v.section_id AND e.dropped_at IS NULL)"
    : "v.enrolled_count";
  const sections = await query(db, `
    SELECT v.section_id, v.course_code, v.course_title, v.section_number, v.capacity,
           ${count} AS enrolled_count,
           v.faculty_name, v.schedule_text, v.room, v.is_active, c.credits
    FROM v_section_enrollment v JOIN courses c USING (course_code) WHERE v.is_active = 1${schema.courseAvailability ? " AND c.is_active = 1" : ""}`);
  res.json({ success: true, sections: sections.map(section => ({
    ...section, enrolled_count: Number(section.enrolled_count),
    available_seats: Math.max(0, section.capacity - Number(section.enrolled_count)),
  })) });
});

router.get("/portal", requireSession, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const data = await transaction(connection => loadPortal(connection, req.user), true);
  res.json({ success: true, data });
});

router.post("/registrations", requireSession, mutation(async (connection, req) => {
  const studentId = text(req.body?.studentId ?? req.user.id, 20, "student ID");
  authorize(req.user, "Admin");
  const { sectionIds } = req.body || {};
  requireCondition(Array.isArray(sectionIds) && sectionIds.length > 0 && sectionIds.length <= 30,
    "Select between 1 and 30 sections.");
  const ids = [...new Set(sectionIds.map(id => text(id, 40, "section ID")))].sort();
  const schema = await portalSchema(connection);
  const canonicalId = await lockStudent(connection, studentId);
  for (const id of ids) await changeEnrollment(connection, req.user, canonicalId, id, false, schema);
  return { message: "Registration saved successfully.", registeredSections: ids };
}));

router.patch("/registrations/:sectionId/drop", requireSession, mutation(async (connection, req) => {
  const studentId = text(req.body?.studentId ?? req.user.id, 20, "student ID");
  authorize(req.user, "Admin");
  const schema = await portalSchema(connection);
  requireCondition(schema.enrollmentDrops, "Course drops require the official Northstar database setup. Contact the portal administrator.", 409);
  const canonicalId = await lockStudent(connection, studentId);
  await changeEnrollment(connection, req.user, canonicalId, text(req.params.sectionId, 40, "section ID"), true, schema);
}));

async function lockStudent(connection, id) {
  const [student] = await query(connection, "SELECT student_id FROM students WHERE student_id = ? FOR UPDATE", [id]);
  requireCondition(student, "Student not found.", 404);
  return student.student_id;
}

async function validateEnrollmentRules(connection, studentId, section, schema) {
  if (schema.advisorRules) {
    const rules = await query(connection,
      "SELECT prerequisite_code FROM advisor_rules WHERE course_code = ? ORDER BY prerequisite_code", [section.course_code]);
    if (rules.length) {
      const completed = await query(connection, `
        SELECT DISTINCT s.course_code FROM published_grades g JOIN sections s USING (section_id)
        WHERE g.student_id = ? AND g.grade NOT IN ('', 'F')`, [studentId]);
      const passed = new Set(completed.map(course => course.course_code.toUpperCase()));
      const missing = missingPrerequisites(rules.map(rule => rule.prerequisite_code), passed);
      requireCondition(!missing.length, `Missing prerequisite: ${missing.join(", ")}.`, 409);
    }
  }

  const enrolled = await query(connection, `
    SELECT s.section_id, s.course_code, s.schedule_text, ${schema.sectionTerms ? "s.semester" : "NULL AS semester"}
    FROM enrollments e JOIN sections s USING (section_id)
    WHERE e.student_id = ? AND s.is_active = 1${schema.enrollmentDrops ? " AND e.dropped_at IS NULL" : ""}
    ORDER BY s.section_id`, [studentId]);
  const conflict = conflictingSection(section, enrolled);
  requireCondition(!conflict, `Schedule conflicts with ${conflict?.course_code}.`, 409);
}

async function changeEnrollment(connection, user, studentId, id, dropping, schema) {
  const { enrollmentDrops, courseAvailability } = schema;
  const section = await sectionForUpdate(connection, id);
  id = section.section_id;
  const state = await academicState(connection, id);
  requireCondition(!state.attendance && !state.draft && !state.published,
    dropping ? "Course drop requires academic review." : "Registration is closed for this section.", 409);
  const dropDate = enrollmentDrops ? "dropped_at" : "NULL AS dropped_at";
  const [prior] = await query(connection,
    `SELECT ${dropDate} FROM enrollments WHERE student_id = ? AND section_id = ?`, [studentId, id]);
  if (dropping) {
    requireCondition(prior && !prior.dropped_at, "Enrollment not found.", 404);
    await query(connection, "UPDATE enrollments SET dropped_at = UTC_TIMESTAMP() WHERE student_id = ? AND section_id = ?", [studentId, id]);
  } else {
    requireCondition(section.is_active, "Section is unavailable.", 409);
    if (courseAvailability) {
      const [course] = await query(connection,
        "SELECT is_active FROM courses WHERE course_code = ? LOCK IN SHARE MODE", [section.course_code]);
      requireCondition(course?.is_active, "This course is unavailable for registration.", 409);
    }
    requireCondition(!prior || prior.dropped_at, "Student is already enrolled.", 409);
    const active = enrollmentDrops ? " AND e.dropped_at IS NULL" : "";
    const [duplicate] = await query(connection, `
      SELECT 1 FROM enrollments e JOIN sections s USING (section_id)
      WHERE e.student_id = ? AND s.course_code = ?${active} LIMIT 1`,
      [studentId, section.course_code]);
    requireCondition(!duplicate, "Student is already enrolled in this course.", 409);
    const roster = await activeRoster(connection, id, enrollmentDrops);
    requireCondition(roster.length < section.capacity, "Section is full.", 409);
    await validateEnrollmentRules(connection, studentId, section, schema);
    if (prior) {
      await query(connection, "UPDATE enrollments SET dropped_at = NULL WHERE student_id = ? AND section_id = ?", [studentId, id]);
    } else {
      await query(connection, "INSERT INTO enrollments (student_id, section_id) VALUES (?, ?)", [studentId, id]);
    }
  }
  const enrollment = { studentId, sectionId: id };
  await audit(connection, user, {
    action: dropping ? "Course dropped" : "Course registered", type: "Enrollment", id: `${id}:${studentId}`,
    sectionId: id, previousValue: dropping ? enrollment : null, newValue: dropping ? null : enrollment,
  });
}

async function facultyRoster(connection, req) {
  const facultyId = text(req.body?.facultyId ?? req.user.id, 20, "faculty ID");
  authorize(req.user, "Faculty", facultyId);
  const section = await sectionForUpdate(connection, text(req.params.sectionId, 40, "section ID"));
  requireCondition(section.is_active && section.faculty_id === facultyId, "Section is not assigned to this faculty.", 403);
  const id = section.section_id;
  const state = await academicState(connection, id);
  requireCondition(!state.published, "Academic records are locked after grade publication.", 409);
  const { enrollmentDrops } = await portalSchema(connection);
  const roster = await activeRoster(connection, id, enrollmentDrops);
  requireCondition(roster.length, "No enrolled students.", 409);
  return { section, id, facultyId, students: roster.map(row => row.student_id) };
}

function submission(value, students, options, complete) {
  requireCondition(value && typeof value === "object" && !Array.isArray(value), "Enter a valid roster submission.");
  const entries = Object.entries(value);
  const roster = new Set(students);
  requireCondition(entries.every(([id, item]) => roster.has(id) && options.has(item)), "Submission includes an invalid student or value.");
  requireCondition(!complete || entries.length === students.length, "Complete every enrolled student's record.");
  return entries;
}

router.put("/sections/:sectionId/attendance", requireSession, mutation(async (connection, req) => {
  const { id, facultyId, students } = await facultyRoster(connection, req);
  const date = text(req.body.date, 10, "session date");
  const parsed = new Date(`${date}T00:00:00Z`);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(new Date());
  requireCondition(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(+parsed) &&
    parsed.toISOString().slice(0, 10) === date && date <= today, "Choose a valid session date.");
  const entries = submission(req.body.marks, students, allowedMarks, true);
  await query(connection, `
    INSERT INTO attendance_sessions (section_id, session_date) VALUES (?, ?)
    ON DUPLICATE KEY UPDATE session_date = VALUES(session_date)`, [id, date]);
  const [{ attendance_id: session }] = await query(connection,
    "SELECT attendance_id FROM attendance_sessions WHERE section_id = ? AND session_date = ?", [id, date]);
  const before = await query(connection, "SELECT student_id, attendance_status FROM attendance_marks WHERE attendance_id = ?", [session]);
  for (const [student, mark] of entries) {
    await query(connection, `INSERT INTO attendance_marks (attendance_id, student_id, attendance_status) VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE attendance_status = VALUES(attendance_status)`, [session, student, mark]);
  }
  await audit(connection, req.user, {
    action: "Attendance saved", type: "Section", id, sectionId: id,
    previousValue: Object.fromEntries(before.map(row => [row.student_id, row.attendance_status])),
    newValue: req.body.marks, note: `Faculty context: ${facultyId}. Date: ${date}`,
  });
}));

router.put("/sections/:sectionId/grades", requireSession, mutation(async (connection, req) => {
  const { section, id, facultyId, students } = await facultyRoster(connection, req);
  const { grades, publish } = req.body;
  requireCondition(typeof publish === "boolean", "Specify whether grades should be published.");
  const entries = submission(grades, students, publish ? allowedGrades : new Set([...allowedGrades, ""]), publish);
  const before = await query(connection, "SELECT student_id, grade FROM draft_grades WHERE section_id = ?", [id]);
  const previous = Object.fromEntries(before.map(row => [row.student_id, row.grade]));
  const values = new Map(entries);
  for (const [student, grade] of values) {
    await query(connection, `INSERT INTO draft_grades (section_id, student_id, grade) VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE grade = VALUES(grade)`, [id, student, grade || null]);
    if (publish) {
      await query(connection, `INSERT INTO published_grades (section_id, student_id, grade, semester, published_at)
        VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`, [id, student, grade, section.semester ?? null]);
    }
  }
  await audit(connection, req.user, {
    action: publish ? "Grades published" : "Grade draft saved", type: "Section", id, sectionId: id,
    previousValue: previous, newValue: grades, note: `Faculty context: ${facultyId}`,
  });
}));

router.put("/admin/classrooms", requireSession, (req, res) => {
  authorize(req.user, "Admin");
  rooms.save(text(req.body?.room, 50, "room"), req.body);
  res.json({ success: true });
});

// Serialize booking writers even when no section exists yet.
async function lockBookings(connection) {
  await query(connection, "SELECT user_id FROM portal_users WHERE role = 'Admin' ORDER BY user_id LIMIT 1 FOR UPDATE");
}

router.post("/admin/sections", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const body = req.body || {};
  const code = text(body.code, 20, "course code").toUpperCase();
  const title = text(body.title, 180, "course title");
  const number = text(body.section, 10, "section number");
  const schedule = text(body.schedule ?? "", 150, "schedule", true) || null;
  const room = text(body.room ?? "", 50, "room", true) || null;
  const semester = text(body.semester ?? "", 40, "semester", true) || null;
  const { enrollmentDrops, sectionTerms } = await portalSchema(connection);
  requireCondition(sectionTerms || !semester, "Saving a section term requires the official Northstar database setup. Contact the portal administrator.", 409);
  const capacity = ["number", "string"].includes(typeof body.capacity) ? Number(body.capacity) : NaN;
  requireCondition(Number.isInteger(capacity) && capacity > 0 && capacity <= 2147483647, "Capacity must be a positive integer.");
  await lockBookings(connection);
  const old = body.id ? await sectionForUpdate(connection, text(body.id, 40, "section ID")) : null;
  if (old) {
    const roster = await activeRoster(connection, old.section_id, enrollmentDrops);
    requireCondition(capacity >= roster.length, "Capacity cannot be below current enrollment.", 409);
    if (old.course_code !== code || old.section_number !== number) {
      const [any] = await query(connection, "SELECT 1 FROM enrollments WHERE section_id = ? LIMIT 1", [old.section_id]);
      const state = await academicState(connection, old.section_id);
      requireCondition(!any && !state.attendance && !state.draft && !state.published,
        "Cannot change course identity with existing enrollments or academic records.", 409);
    }
  }
  await query(connection, `
    INSERT INTO courses (course_code, course_title) VALUES (?, ?)
    ON DUPLICATE KEY UPDATE course_code = VALUES(course_code)`, [code, title]);
  const [course] = await query(connection, "SELECT course_title FROM courses WHERE course_code = ?", [code]);
  requireCondition(course.course_title === title, "Use the existing catalog title for this course code.", 409);
  const id = old?.section_id || randomUUID();
  const values = [code, number, capacity, body.schedule === undefined && old ? old.schedule_text : schedule,
    body.room === undefined && old ? old.room : room];
  if (sectionTerms) values.push(body.semester === undefined && old ? old.semester : semester);
  if (!old || old.is_active) await rooms.checkBooking(connection, {
    section_id: id, schedule_text: values[3], room: values[4], semester: values[5],
  });
  if (old && old.room !== values[4]) await audit(connection, req.user, {
    action: "Classroom changed", type: "Section", id, sectionId: id,
    previousValue: old.room, newValue: values[4],
  });
  if (old) {
    await query(connection, `UPDATE sections SET course_code = ?, section_number = ?, capacity = ?,
      schedule_text = ?, room = ?${sectionTerms ? ", semester = ?" : ""} WHERE section_id = ?`, [...values, id]);
  } else {
    await query(connection, `INSERT INTO sections (section_id, course_code, section_number, capacity,
      schedule_text, room${sectionTerms ? ", semester" : ""}) VALUES (?, ?, ?, ?, ?, ?${sectionTerms ? ", ?" : ""})`,
      [id, ...values]);
  }
  await audit(connection, req.user, {
    action: old ? "Section updated" : "Section created", type: "Section", id, sectionId: id,
    previousValue: old, newValue: { code, title, section: number, capacity, schedule, room, semester },
  });
  return { sectionId: id };
}));

router.patch("/admin/sections/:sectionId", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  await lockBookings(connection);
  const section = await sectionForUpdate(connection, text(req.params.sectionId, 40, "section ID"));
  const id = section.section_id;
  const { active, facultyId } = req.body || {};
  requireCondition((active === undefined) !== (facultyId === undefined), "Choose one section change.");
  let change;
  if (active !== undefined) {
    requireCondition(typeof active === "boolean", "Enter a valid section status.");
    if (active) await rooms.checkBooking(connection, section);
    await query(connection, "UPDATE sections SET is_active = ? WHERE section_id = ?", [active, id]);
    change = { action: active ? "Section restored" : "Section archived", previousValue: Boolean(section.is_active), newValue: active };
  } else {
    requireCondition(section.is_active, "Restore this section before assigning faculty.", 409);
    let assignedId = null;
    if (facultyId !== null) {
      const [faculty] = await query(connection, "SELECT faculty_id FROM faculty WHERE faculty_id = ?", [text(facultyId, 20, "faculty ID")]);
      requireCondition(faculty, "Faculty not found.", 404);
      assignedId = faculty.faculty_id;
    }
    await query(connection, "UPDATE sections SET faculty_id = ? WHERE section_id = ?", [assignedId, id]);
    change = { action: "Faculty assignment changed", previousValue: section.faculty_id, newValue: assignedId };
  }
  await audit(connection, req.user, { ...change, type: "Section", id, sectionId: id });
}));

router.patch("/admin/student-payments/:paymentId", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const id = text(req.params.paymentId, 40, "payment ID");
  const note = text(req.body?.note, 1500, "review note");
  const status = req.body?.status;
  requireCondition(["Verified", "Rejected"].includes(status), "Enter a valid payment status.");
  const result = await query(connection, `
    UPDATE student_payments SET payment_status = ?, review_note = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP()
    WHERE payment_id = ? AND payment_status = 'Pending'`, [status, note, req.user.name, id]);
  requireCondition(result.affectedRows === 1, "Only pending payments can be reviewed.", 409);
  await audit(connection, req.user, {
    action: `Payment ${status.toLowerCase()}`, type: "Payment", id,
    previousValue: "Pending", newValue: status, note,
  });
}));

const directories = {
  students: { table: "students", key: "student_id", role: "Student" },
  faculty: { table: "faculty", key: "faculty_id", role: "Faculty" },
};

function contact(value, kind) {
  const normalized = text(value, kind === "email" ? 150 : 30, kind, true);
  const pattern = kind === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/ : /^[+0-9(). -]+$/;
  requireCondition(!normalized || (pattern.test(normalized) && (kind === "email" || /\d/.test(normalized))), `Enter a valid ${kind}.`);
  return normalized || null;
}

function checkEditMode(mode, current) {
  requireCondition(mode === undefined || ["create", "update"].includes(mode), "Choose a valid save operation.");
  requireCondition(mode !== "create" || !current, "That ID already exists. Select the record to edit it.", 409);
  requireCondition(mode !== "update" || current, "Record not found.", 404);
}

router.patch("/profiles/me", requireSession, mutation(async (connection, req) => {
  requireCondition(
    ["Student", "Faculty"].includes(req.user.role),
    "Permission denied.", 403
  );

  const isFaculty = req.user.role === "Faculty";

  const { table, key, role: type } =
    directories[isFaculty ? "faculty" : "students"];

  const body = req.body || {};

  const allowed = {
    email: "email",
    phone: "phone",
    ...(isFaculty ? {
     emergencyContact: "emergency_contact",
  dateOfBirth: "date_of_birth",
  educationalQualification: "educational_qualification",
  profilePicture: "profile_picture"
    } : {})
  };

  const fields = Object.keys(body);

  requireCondition(
    fields.length &&
    fields.every(field => Object.hasOwn(allowed, field)),
    "One or more profile fields cannot be changed."
  );

  const [profile] = await query(
    connection,
    `SELECT ${key} FROM ${table} WHERE ${key} = ? FOR UPDATE`,
    [req.user.id]
  );

  requireCondition(profile, "University profile not found.", 404);

  const updates = [];
  const values = [];

  for (const field of fields) {
    let value = body[field];
    if (field === "profilePicture") {
  requireCondition(
    typeof value === "string",
    "Invalid profile picture."
  );

  const match = value.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/
  );

  requireCondition(match, "Invalid image format.");

  const image = Buffer.from(match[2], "base64");

  requireCondition(
    image.length > 0 &&
    image.length <= 2 * 1024 * 1024 &&
    image.toString("base64") === match[2],
    "Invalid image or image exceeds 2 MB."
  );

  const mime = match[1];

  const validSignature =
    (mime === "image/jpeg" &&
      image.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) ||
    (mime === "image/png" &&
      image.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      )) ||
    (mime === "image/webp" &&
      image.toString("ascii", 0, 4) === "RIFF" &&
      image.toString("ascii", 8, 12) === "WEBP");

  requireCondition(validSignature, "Invalid image content.");

  updates.push("profile_picture = ?");
  values.push(image);

  updates.push("profile_picture_mime = ?");
  values.push(mime);

  continue;
}

    if (["email", "phone"].includes(field)) {
      value = contact(value, field);
    } else if (field === "emergencyContact") {
      value = contact(value, "phone");
    } else if (field === "educationalQualification") {
      value = text(value, 255, "Education", true) || null;
    } else if (field === "dateOfBirth") {
      if (value === "" || value === null) {
        value = null;
      } else {
        const date = new Date(value);

        requireCondition(
          typeof value === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(value) &&
          !Number.isNaN(date.getTime()) &&
          date.toISOString().slice(0, 10) === value &&
          value <= new Date().toISOString().slice(0, 10),
          "Enter a valid date of birth."
        );
      }
    }

    updates.push(`${allowed[field]} = ?`);
    values.push(value);
  }

  await query(
    connection,
    `UPDATE ${table} SET ${updates.join(", ")} WHERE ${key} = ?`,
    [...values, req.user.id]
  );

  await audit(connection, req.user, {
    action: "Contact profile updated",
    type,
    id: req.user.id,
    newValue: fields
  });
}));

router.put("/admin/directory/:directory/:id", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const directory = req.params.directory;
  requireCondition(Object.hasOwn(directories, directory), "Directory not found.", 404);
  const { table, key, role: type } = directories[directory];
  const id = text(req.params.id, 20, "university ID");
  const body = req.body || {};
  const name = text(body.name, 120, "name");
  const email = contact(body.email ?? "", "email");
  const phone = contact(body.phone ?? "", "phone");
  const department = text(body.department ?? "", 100, "department", true) || null;
  const designation = type === "Faculty" ? text(body.designation ?? "", 100, "designation", true) || null : null;
  const [old] = await query(connection, `SELECT * FROM ${table} WHERE ${key} = ? FOR UPDATE`, [id]);
  checkEditMode(body.mode, old);
  const columns = type === "Faculty" ? ", designation" : "";
  const insertValue = type === "Faculty" ? ", ?" : "";
  const assignment = type === "Faculty" ? ", designation = ?" : "";
  const values = [name, email, phone, department];
  if (type === "Faculty") values.push(designation);
  if (old) {
    await query(connection, `UPDATE ${table} SET full_name = ?, email = ?, phone = ?, department = ?
      ${assignment} WHERE ${key} = ?`, [...values, id]);
  } else {
    await query(connection, `INSERT INTO ${table} (${key}, full_name, email, phone, department${columns})
      VALUES (?, ?, ?, ?, ?${insertValue})`, [id, ...values]);
  }
  await query(connection, "UPDATE portal_users SET full_name = ? WHERE user_id = ? AND role = ?", [name, id, type]);
  await audit(connection, req.user, { action: old ? `${type} updated` : `${type} created`, type, id,
    previousValue: old && { name: old.full_name, department: old.department },
    newValue: { name, department } });
}));

router.patch("/admin/directory/:directory/:id/account", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  requireCondition(Object.hasOwn(directories, req.params.directory), "Directory not found.", 404);
  const { role } = directories[req.params.directory];
  const id = text(req.params.id, 20, "university ID");
  const active = req.body?.active;
  requireCondition(typeof active === "boolean", "Specify the account status.");
  const [account] = await query(connection, "SELECT user_id, is_active FROM portal_users WHERE user_id = ? AND role = ? FOR UPDATE", [id, role]);
  requireCondition(account, "No matching sign-in account exists for this profile.", 404);
  if (Boolean(account.is_active) === active) return;
  await query(connection, "UPDATE portal_users SET is_active = ? WHERE user_id = ?", [active, account.user_id]);
  if (!active) await query(connection, "UPDATE portal_sessions SET expires_at = UTC_TIMESTAMP() WHERE user_id = ? AND expires_at > UTC_TIMESTAMP()", [account.user_id]);
  await audit(connection, req.user, { action: active ? "Account activated" : "Account deactivated", type: role,
    id: account.user_id, previousValue: Boolean(account.is_active), newValue: active });
}));

router.put("/admin/courses/:code", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const id = text(req.params.code, 20, "course code").toUpperCase();
  const title = text(req.body?.title, 180, "course title");
  const input = req.body.credits;
  const credits = input === "" || input === null ? null
    : ["number", "string"].includes(typeof input) ? Number(input) : NaN;
  requireCondition(credits === null || (Number.isFinite(credits) && credits >= 0 && credits <= 99.9 &&
    Number.isInteger(credits * 10)), "Credits must be between 0 and 99.9 with at most one decimal place.");
  const [old] = await query(connection, "SELECT * FROM courses WHERE course_code = ? FOR UPDATE", [id]);
  checkEditMode(req.body.mode, old);
  const upsert = req.body.mode === "create" ? "" :
    " ON DUPLICATE KEY UPDATE course_title = VALUES(course_title), credits = VALUES(credits)";
  await query(connection, `INSERT INTO courses (course_code, course_title, credits) VALUES (?, ?, ?)${upsert}`, [id, title, credits]);
  await audit(connection, req.user, { action: old ? "Course updated" : "Course created", type: "Course", id,
    previousValue: old, newValue: { title, credits } });
}));

router.patch("/admin/courses/:code/availability", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const id = text(req.params.code, 20, "course code").toUpperCase();
  const active = req.body?.active;
  requireCondition(typeof active === "boolean", "Specify course availability.");
  const { courseAvailability } = await portalSchema(connection);
  requireCondition(courseAvailability, "Course-wide availability is unavailable on the official schema. Manage individual sections instead.", 409);
  const [old] = await query(connection, "SELECT is_active FROM courses WHERE course_code = ? FOR UPDATE", [id]);
  requireCondition(old, "Course not found.", 404);
  if (Boolean(old.is_active) === active) return;
  await query(connection, "UPDATE courses SET is_active = ? WHERE course_code = ?", [active, id]);
  await audit(connection, req.user, { action: active ? "Course made available" : "Course closed to registration",
    type: "Course", id, previousValue: Boolean(old.is_active), newValue: active });
}));

function amount(value) {
  requireCondition(["string", "number"].includes(typeof value) && /^\d{1,10}(?:\.\d{1,2})?$/.test(String(value)), "Enter a valid payment amount.");
  return Number(value).toFixed(2);
}

function paymentDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  requireCondition(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === date && date >= "1000-01-01",
    "Choose a valid payment date.");
  return date;
}

router.post("/students/me/payments", requireSession, mutation(async (connection, req) => {
  requireCondition(req.user.role === "Student", "Permission denied.", 403);
  const body = req.body || {};
  requireCondition(Object.keys(body).every(field => ["date", "amount", "reference"].includes(field)),
    "Provide only the payment amount, date and transaction reference.");
  const date = paymentDate(body.date);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(new Date());
  requireCondition(date <= today, "Payment date cannot be in the future.");
  const total = amount(body.amount);
  requireCondition(Number(total) > 0, "Payment amount must be greater than zero.");
  const reference = text(body.reference, 100, "transaction reference");
  requireCondition(/^[A-Za-z0-9][A-Za-z0-9 ./_-]*$/.test(reference), "Enter a valid transaction reference.");
  // The reference-derived ID makes concurrent claims for the same reference collide on the existing primary key.
  const id = createHash("sha256").update(reference.toUpperCase()).digest("hex").slice(0, 40);
  const [duplicate] = await query(connection,
    "SELECT 1 FROM student_payments WHERE transaction_reference = ? LIMIT 1", [reference]);
  requireCondition(!duplicate, "This transaction reference has already been submitted.", 409);
  await query(connection, `
    INSERT INTO student_payments (payment_id, student_id, amount, payment_date, transaction_reference, payment_status)
    VALUES (?, ?, ?, ?, ?, 'Pending')`, [id, req.user.id, total, date, reference]);
  await audit(connection, req.user, { action: "Student payment submitted", type: "Payment", id, newValue: "Pending" });
  return { paymentId: id };
}));

router.post("/admin/faculty-payments", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const { facultyId, month, type, basic, allowance, deduction, method } = req.body || {};
  const [faculty] = await query(connection, "SELECT faculty_id FROM faculty WHERE faculty_id = ? FOR UPDATE", [text(facultyId, 20, "faculty ID")]);
  requireCondition(faculty, "Faculty not found.", 404);
  requireCondition(typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month), "Choose a valid payment month.");
  requireCondition(["Salary", "Honorarium"].includes(type), "Choose a valid payment type.");
  const amounts = [amount(basic), amount(allowance), amount(deduction)];
  requireCondition(Number(amounts[0]) > 0, "Basic pay must be greater than zero.");
  requireCondition(Math.round(amounts[0] * 100) + Math.round(amounts[1] * 100) >= Math.round(amounts[2] * 100),
    "Deduction cannot exceed the gross amount.");
  const paymentMethod = text(method ?? "", 60, "payment method", true) || null;
  const [duplicate] = await query(connection, `SELECT 1 FROM faculty_payments
    WHERE faculty_id = ? AND payment_month = ? AND payment_type = ?
      AND (payment_type = 'Salary' OR (basic_amount = ? AND allowance = ? AND deduction = ? AND payment_method <=> ?))
    LIMIT 1`, [faculty.faculty_id, month, type, ...amounts, paymentMethod]);
  requireCondition(!duplicate, "A matching faculty payment already exists.", 409);
  const id = randomUUID();
  await query(connection, `INSERT INTO faculty_payments (faculty_payment_id, faculty_id, payment_month, payment_type,
    basic_amount, allowance, deduction, payment_method, payment_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
    [id, faculty.faculty_id, month, type, ...amounts, paymentMethod]);
  await audit(connection, req.user, { action: "Faculty payment created", type: "Faculty Payment", id,
    newValue: { facultyId, month, type, status: "Pending" } });
  return { paymentId: id };
}));

router.patch("/admin/faculty-payments/:paymentId", requireSession, mutation(async (connection, req) => {
  authorize(req.user, "Admin");
  const id = text(req.params.paymentId, 40, "payment ID");
  const { date, reference } = req.body || {};
  paymentDate(date);
  const paymentReference = text(reference, 100, "transaction reference");
  const [payment] = await query(connection, "SELECT faculty_id FROM faculty_payments WHERE faculty_payment_id = ?", [id]);
  requireCondition(payment, "Faculty payment not found.", 404);
  await query(connection, "SELECT faculty_id FROM faculty WHERE faculty_id = ? FOR UPDATE", [payment.faculty_id]);
  const [duplicate] = await query(connection, `SELECT 1 FROM faculty_payments WHERE faculty_id = ?
    AND transaction_reference = ? AND payment_status = 'Paid' AND faculty_payment_id <> ? LIMIT 1`,
    [payment.faculty_id, paymentReference, id]);
  requireCondition(!duplicate, "That transaction reference has already been recorded for this faculty member.", 409);
  const updated = await query(connection, `UPDATE faculty_payments SET payment_status = 'Paid', payment_date = ?,
    transaction_reference = ? WHERE faculty_payment_id = ? AND payment_status = 'Pending'`,
    [date, paymentReference, id]);
  requireCondition(updated.affectedRows === 1, "Only pending faculty payments can be marked paid.", 409);
  await audit(connection, req.user, { action: "Faculty payment marked paid", type: "Faculty Payment", id,
    previousValue: "Pending", newValue: "Paid" });
}));

module.exports = router;
