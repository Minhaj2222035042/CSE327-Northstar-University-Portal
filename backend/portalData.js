const { portalSchema, currentTerm } = require("./portalSchema");
const { gradePoints, studentAcademicSummaries } = require("./academicSummary");
const { scheduledMeetings } = require("./enrollmentRules");

async function query(connection, sql, values = []) {
  const [rows] = await connection.execute(sql, values);
  return rows;
}

function records(rows, key, column, value, defaults = () => ({})) {
  const groups = new Map();
  for (const row of rows) {
    const id = row[key];
    if (!groups.has(id)) groups.set(id, { sectionId: row.sectionId, ...defaults(row), [column]: Object.create(null) });
    if (row.studentId !== null) groups.get(id)[column][row.studentId] = row[value];
  }
  return [...groups.values()];
}

async function loadPortal(connection, user, workspace) {
  const id = user.id;
  const admin = user.role === "Admin";
  const student = user.role === "Student";
  const faculty = user.role === "Faculty";
  const schema = await portalSchema(connection);
  const activeEnrollment = schema.enrollmentDrops ? " AND e.dropped_at IS NULL" : "";
  const courseActive = schema.courseAvailability ? "c.is_active" : "1";

  const studentScope = student ? " WHERE st.student_id = ?" : faculty
    ? ` WHERE EXISTS (SELECT 1 FROM enrollments e JOIN sections s USING (section_id)
        WHERE e.student_id = st.student_id AND s.faculty_id = ?${activeEnrollment})` : "";
  const sectionScope = faculty ? " WHERE s.faculty_id = ?" : student
    ? ` WHERE (s.is_active = 1 AND ${courseActive} = 1) OR EXISTS (SELECT 1 FROM enrollments e
        WHERE e.section_id = s.section_id AND e.student_id = ?)` : "";
  const enrollmentScope = student ? " AND e.student_id = ?" : faculty ? " AND s.faculty_id = ?" : "";
  const academicScope = student ? " AND r.student_id = ?" : faculty ? " AND s.faculty_id = ?" : "";
  const scoped = admin ? [] : [id];

  const students = await query(connection,
    "SELECT st.student_id AS id, st.full_name AS name, st.department" +
    (faculty ? "" : ", st.email, st.phone") + " FROM students st" + studentScope + " ORDER BY st.student_id", scoped);
  const facultyRows = await query(connection,
    "SELECT faculty_id AS id, full_name AS name, department, designation" +
    (student ? "" : ", email, phone") + " FROM faculty" +
    (faculty ? " WHERE faculty_id = ?" : "") + " ORDER BY faculty_id", faculty ? [id] : []);
  if ((student && students[0]?.id !== id) || (faculty && facultyRows[0]?.id !== id)) {
    throw Object.assign(new Error("No matching university profile is linked to this account. Contact the portal administrator."), { status: 403 });
  }
  const courses = student ? [] : await query(connection, `SELECT c.course_code AS id, c.course_code AS code, c.course_title AS title,
    c.credits, ${courseActive} AS active FROM courses c ORDER BY c.course_code`);
  const advisorRules = !student && schema.advisorRules
    ? await query(connection, "SELECT course_code AS code, prerequisite_code AS prerequisite, reason FROM advisor_rules ORDER BY prerequisite_code")
    : [];
  const sections = await query(connection, `
    SELECT s.section_id AS id, s.course_code AS code, c.course_title AS title, s.section_number AS section,
           s.faculty_id AS facultyId, s.capacity, c.credits, s.schedule_text AS schedule, s.room,
           ${schema.plans ? "s.planned_classes" : "NULL"} AS plannedClasses,
           (SELECT MAX(h.activity_timestamp) FROM activity_history h
            WHERE h.section_id = s.section_id AND h.activity_type = 'Classroom changed') AS roomChangedAt,
           ${schema.sectionTerms ? "s.semester" : "NULL"} AS semester, s.is_active AS active, ${courseActive} AS courseActive,
           (SELECT COUNT(*) FROM enrollments e WHERE e.section_id = s.section_id${activeEnrollment}) AS enrolled,
           (EXISTS (SELECT 1 FROM attendance_sessions a WHERE a.section_id = s.section_id) OR
            EXISTS (SELECT 1 FROM draft_grades d WHERE d.section_id = s.section_id) OR
            EXISTS (SELECT 1 FROM published_grades p WHERE p.section_id = s.section_id)) AS academicLocked
    FROM sections s JOIN courses c USING (course_code)` + sectionScope + " ORDER BY s.course_code, s.section_number", scoped);
  const enrollments = await query(connection, `
    SELECT e.enrollment_id AS id, e.student_id AS studentId, e.section_id AS sectionId
    FROM enrollments e JOIN sections s USING (section_id) WHERE 1 = 1${activeEnrollment}` + enrollmentScope, scoped);
  const published = await query(connection, `
    SELECT r.section_id AS sectionId, r.student_id AS studentId, r.grade, r.semester, r.published_at AS publishedAt,
           ${!student && schema.corrections ? "r.reopen_reason" : "NULL"} AS reason, s.course_code AS code
    FROM published_grades r JOIN sections s USING (section_id) WHERE 1 = 1` + academicScope, scoped);
  const rooms = require("./classrooms");
  const directory = rooms.directory();
  const facultyNames = new Map(facultyRows.map(person=>[person.id,person.name]));
  const catalogSections = sections.map(section => ({
    ...section, active: Boolean(section.active), courseActive: Boolean(section.courseActive), enrolled: Number(section.enrolled),
    academicLocked: Boolean(section.academicLocked),
    meetings: scheduledMeetings(section.schedule),
    classroom: directory[rooms.key(section.room)] || null,
    facultyName: facultyNames.get(section.facultyId) || null,
    credits: section.credits === null ? null : Number(section.credits),
  }));
  const catalogCourses = courses.map(course => ({
    ...course, active: Boolean(course.active), credits: course.credits === null ? null : Number(course.credits),
  }));
  const enrollmentHistory = !faculty ? await query(connection, `
    SELECT enrollment_id AS id, student_id AS studentId, section_id AS sectionId, enrolled_at AS enrolledAt,
           ${schema.enrollmentDrops ? "dropped_at" : "NULL"} AS droppedAt
    FROM enrollments${student ? " WHERE student_id = ?" : ""} ORDER BY enrollment_id DESC`, scoped) : [];
  const accounts = admin ? await query(connection, `
    SELECT user_id AS id, role, is_active AS active FROM portal_users WHERE role IN ('Student', 'Faculty')`) : [];
  const accountStatus = new Map(accounts.map(account => [`${account.role}:${account.id}`, Boolean(account.active)]));
  const markFields = `SELECT a.attendance_id AS id, a.section_id AS sectionId, a.session_date AS date,
      r.student_id AS studentId, r.attendance_status AS mark
    FROM attendance_sessions a JOIN sections s USING (section_id)
    JOIN attendance_marks r USING (attendance_id)`;
  // An admin needs marks only for the two selected contexts. Avoid loading every historical session.
  const limited = admin && workspace;
  const marks = limited ? await query(connection,`
    ${markFields} WHERE s.faculty_id=?
    UNION ALL ${markFields} WHERE r.student_id=? AND NOT(s.faculty_id <=> ?)
    ORDER BY date`, [workspace.faculty || facultyRows[0]?.id || "",workspace.student || students[0]?.id || "",
      workspace.faculty || facultyRows[0]?.id || ""]) :
    await query(connection,markFields+" WHERE 1=1"+academicScope+" ORDER BY a.session_date",scoped);
  const draft = student ? [] : await query(connection, `
    SELECT r.section_id AS sectionId, r.student_id AS studentId, r.grade, ${schema.corrections ? "r.submitted_at" : "NULL"} AS submittedAt, ${schema.assessments ? "r.assessment" : "NULL"} AS assessment
    FROM draft_grades r JOIN sections s USING (section_id) WHERE 1 = 1` + academicScope, scoped);
  const studentPayments = faculty ? [] : await query(connection, `
    SELECT p.payment_id AS id, p.student_id AS studentId, st.full_name AS student, p.amount,
           p.payment_date AS date, COALESCE(p.transaction_reference, '') AS reference, p.payment_status AS status,
           p.review_note AS note, p.reviewed_by AS reviewedBy, p.reviewed_at AS reviewedAt
    FROM student_payments p JOIN students st USING (student_id)` +
    (student ? " WHERE p.student_id = ?" : "") + " ORDER BY p.payment_date DESC", student ? [id] : []);
  const studentInvoices = faculty || !schema.invoices ? [] : await query(connection, `
    SELECT invoice_id AS id, student_id AS studentId, invoice_description AS description,
           amount, invoice_status AS status
    FROM student_invoices` + (student ? " WHERE student_id = ?" : "") + " ORDER BY invoice_id", student ? [id] : []);
  const facultyPayments = student ? [] : await query(connection, `
    SELECT faculty_payment_id AS id, faculty_id AS facultyId, payment_month AS month, payment_type AS type,
           basic_amount AS basic, allowance, deduction, payment_date AS date, payment_method AS method,
           transaction_reference AS reference, payment_status AS status
    FROM faculty_payments` + (faculty ? " WHERE faculty_id = ?" : "") + " ORDER BY payment_month DESC", faculty ? [id] : []);
  const history = !admin || limited ? [] : await query(connection, `
    SELECT h.activity_id AS id, h.source AS actorRole, h.actor_id AS actorId, h.actor_name AS actorName,
           h.section_id AS section, h.activity_type AS action, h.target_type AS targetType,
           h.target_id AS targetId, h.activity_timestamp AS timestamp, h.change_details AS details
    FROM activity_history h ORDER BY h.activity_id DESC LIMIT 500`);

  const enrolledIds = new Set(enrollments.map(row => row.sectionId));
  const academicSummaries = faculty ? [] : studentAcademicSummaries(students, catalogSections, enrollments, published);
  return {
    currentTerm: await currentTerm(connection, schema),
    assessmentPolicy: student ? undefined : require("./assessment").policy,
    assessments: student ? undefined : records(draft.filter(row => row.assessment).map(row => ({
      ...row, assessment: typeof row.assessment === "string" ? JSON.parse(row.assessment) : row.assessment,
    })), "sectionId", "results", "assessment"),
    semesterHistory: student ? academicSummaries[0]?.semesters ?? [] : [],
    roomSections: student ? catalogSections.filter(row => row.active).map(
      ({ id, code, title, section, room, classroom, roomChangedAt, schedule, facultyName, active }) =>
        ({ id, code, title, section, room, classroom, roomChangedAt, schedule, facultyName, active })) : undefined,
    version: 2,
    capabilities: schema,
    advisorRules,
    students: admin ? students.map(profile => ({ ...profile, accountActive: accountStatus.get(`Student:${profile.id}`) ?? null })) : students,
    faculty: admin ? facultyRows.map(profile => ({ ...profile, accountActive: accountStatus.get(`Faculty:${profile.id}`) ?? null })) : facultyRows,
    courses: catalogCourses,
    sections: student ? catalogSections.filter(row => enrolledIds.has(row.id)) : catalogSections,
    enrollments,
    enrollmentHistory: admin ? enrollmentHistory : [],
    attendance: records(marks, "id", "marks", "mark", row => ({ date: row.date })),
    reopened: student ? undefined : records(published.filter(r=>r.reason),"sectionId","reasons","reason"),
    submitted: student ? undefined : records(draft.filter(r=>r.submittedAt),"sectionId","dates","submittedAt"),
    draftGrades: records(draft, "sectionId", "grades", "grade"),
    publishedGrades: records(published, "sectionId", "grades", "grade", row => ({
      semester: row.semester, publishedAt: row.publishedAt,
    })),
    gradePoints,
    academicSummaries,
    studentPayments: studentPayments.map(payment => ({ ...payment, amount: Number(payment.amount) })),
    studentInvoices: studentInvoices.map(invoice => ({ ...invoice, amount: Number(invoice.amount) })),
    facultyPayments: facultyPayments.map(payment => ({
      ...payment, basic: Number(payment.basic), allowance: Number(payment.allowance), deduction: Number(payment.deduction),
    })),
    activityHistory: history.map(require("./activity").format),
  };
}

module.exports = { loadPortal, query };
