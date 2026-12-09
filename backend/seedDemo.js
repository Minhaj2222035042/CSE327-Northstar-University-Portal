const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { portalSchema } = require("./portalSchema");

const scrypt = promisify(crypto.scrypt);
const demos = [
  { id: "2026001", name: "Northstar Demo Student", role: "Student", password: "Student@123" },
  { id: "F001", name: "Northstar Demo Faculty", role: "Faculty", password: "Faculty@123" },
  { id: "A001", name: "Northstar Demo Admin", role: "Admin", password: "Admin@123" },
];

async function reserveId(connection, demo) {
  const profile = demo.role === "Student" ? { table: "students", key: "student_id" }
    : demo.role === "Faculty" ? { table: "faculty", key: "faculty_id" } : null;

  for (let attempt = 0; attempt < 100; attempt++) {
    const id = attempt === 0 ? demo.id : `${demo.id}-DEMO${attempt === 1 ? "" : attempt}`;
    const [[account]] = await connection.execute(
      "SELECT full_name, role, is_active, password_salt, password_hash FROM portal_users WHERE user_id = ? FOR UPDATE", [id]);
    if (account) {
      if (account.full_name !== demo.name || account.role !== demo.role || !account.is_active) continue;
      const hash = (await scrypt(demo.password, account.password_salt, 64)).toString("hex");
      if (hash === account.password_hash) return id;
      continue;
    }
    if (profile) {
      const [[existing]] = await connection.execute(
        `SELECT full_name FROM ${profile.table} WHERE ${profile.key} = ? FOR UPDATE`, [id]);
      if (existing && ![demo.name, `Demo ${demo.role}`].includes(existing.full_name)) continue;
      if (!existing) {
        await connection.execute(`INSERT INTO ${profile.table} (${profile.key}, full_name) VALUES (?, ?)`, [id, demo.name]);
      }
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = (await scrypt(demo.password, salt, 64)).toString("hex");
    await connection.execute(
      "INSERT INTO portal_users (user_id, full_name, role, password_salt, password_hash) VALUES (?, ?, ?, ?, ?)",
      [id, demo.name, demo.role, salt, hash]);
    return id;
  }
  throw new Error(`No available demo ID for ${demo.role}.`);
}

async function assignDemoSection(connection, facultyId) {
  const [[assigned]] = await connection.execute(
    "SELECT 1 FROM sections WHERE faculty_id = ? AND is_active = 1 LIMIT 1", [facultyId]);
  if (assigned) return;
  const title = "Northstar Demo Course";
  let code;
  for (let attempt = 1; attempt <= 100 && !code; attempt++) {
    const candidate = `NSDEMO${attempt}`;
    const [[row]] = await connection.execute("SELECT course_title FROM courses WHERE course_code = ? FOR UPDATE", [candidate]);
    if (row && row.course_title !== title) continue;
    if (!row) await connection.execute("INSERT INTO courses (course_code, course_title, credits) VALUES (?, ?, 3)", [candidate, title]);
    code = candidate;
  }
  if (!code) throw new Error("No available demonstration course code.");
  const [rows] = await connection.execute("SELECT section_number FROM sections WHERE course_code = ?", [code]);
  const sections = new Set(rows.map(row => row.section_number));
  let number = 1;
  while (sections.has(String(number))) number++;
  await connection.execute(`
    INSERT INTO sections (section_id, course_code, section_number, faculty_id, capacity, schedule_text, room, semester)
    VALUES (?, ?, ?, ?, 20, 'Mon 10:00 AM', 'Demo room', 'Demo term')`,
    [crypto.randomUUID(), code, String(number), facultyId]);
}

async function seedPracticeRecords(connection, accounts) {
  const [{ id: student }, { id: faculty }, { id: admin }, { id: otherStudent }, { id: otherFaculty }] = accounts;
  const sections = [
    { id: "NSP2-OPEN", course: "NSP201", title: "Northstar Practice Registration", assigned: faculty, schedule: "Sun 9:00 AM" },
    { id: "NSP2-DRAFT", course: "NSP202", title: "Northstar Practice Draft Grades", assigned: faculty, schedule: "Tue 10:00 AM" },
    { id: "NSP2-PUBLISHED", course: "NSP203", title: "Northstar Practice Published Grades", assigned: otherFaculty, schedule: "Thu 11:00 AM" },
  ];
  for (const { id, course, title, assigned, schedule } of sections) {
    const [[catalog]] = await connection.execute("SELECT course_title FROM courses WHERE course_code = ? FOR UPDATE", [course]);
    if (catalog && catalog.course_title !== title) throw new Error(`Practice course ID ${course} is occupied.`);
    if (!catalog) await connection.execute("INSERT INTO courses (course_code, course_title, credits) VALUES (?, ?, 3)", [course, title]);
    const [[section]] = await connection.execute("SELECT course_code, faculty_id FROM sections WHERE section_id = ? FOR UPDATE", [id]);
    if (section && (section.course_code !== course || section.faculty_id !== assigned)) {
      throw new Error(`Practice section ID ${id} is in use with different course or faculty data.`);
    }
    if (!section) {
      await connection.execute(`INSERT INTO sections
        (section_id, course_code, section_number, faculty_id, capacity, schedule_text, room, semester)
        VALUES (?, ?, '1', ?, 20, ?, 'Practice room', 'Demo term')`, [id, course, assigned, schedule]);
    }
  }
  for (const sectionId of ["NSP2-DRAFT", "NSP2-PUBLISHED"]) {
    for (const id of [student, otherStudent]) {
      await connection.execute(`INSERT INTO enrollments (student_id, section_id) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE enrollment_id = enrollment_id`, [id, sectionId]);
    }
  }
  const date = "2025-01-15";
  await connection.execute(`INSERT INTO attendance_sessions (section_id, session_date) VALUES ('NSP2-DRAFT', ?)
    ON DUPLICATE KEY UPDATE attendance_id = attendance_id`, [date]);
  const [[session]] = await connection.execute(`SELECT attendance_id FROM attendance_sessions
    WHERE section_id = 'NSP2-DRAFT' AND session_date = ?`, [date]);
  await connection.execute(`INSERT INTO attendance_marks (attendance_id, student_id, attendance_status)
    VALUES (?, ?, 'Present'), (?, ?, 'Late') ON DUPLICATE KEY UPDATE mark_id = mark_id`,
    [session.attendance_id, student, session.attendance_id, otherStudent]);
  await connection.execute(`INSERT INTO draft_grades (section_id, student_id, grade) VALUES ('NSP2-DRAFT', ?, 'A-')
    ON DUPLICATE KEY UPDATE draft_grade_id = draft_grade_id`, [student]);
  await connection.execute(`INSERT INTO published_grades (section_id, student_id, grade, semester, published_at)
    VALUES ('NSP2-PUBLISHED', ?, 'B+', 'Demo term', UTC_TIMESTAMP()),
           ('NSP2-PUBLISHED', ?, 'A', 'Demo term', UTC_TIMESTAMP())
    ON DUPLICATE KEY UPDATE published_grade_id = published_grade_id`, [student, otherStudent]);
  await connection.execute(`INSERT INTO student_payments (payment_id, student_id, amount, payment_date, transaction_reference, payment_status)
    VALUES ('NSP2-TUITION-PENDING', ?, 900, ?, 'NSP2-TUITION-PENDING', 'Pending'),
           ('NSP2-TUITION-VERIFIED', ?, 450, ?, 'NSP2-TUITION-VERIFIED', 'Verified')
    ON DUPLICATE KEY UPDATE payment_id = payment_id`, [student, date, otherStudent, date]);
  await connection.execute(`INSERT INTO student_invoices (invoice_id, student_id, invoice_description, amount)
    VALUES ('NSP2-INVOICE', ?, 'Practice tuition invoice', 900) ON DUPLICATE KEY UPDATE invoice_id = invoice_id`, [student]);
  await connection.execute(`INSERT INTO faculty_payments
    (faculty_payment_id, faculty_id, payment_month, payment_type, basic_amount, allowance, deduction, payment_status)
    VALUES ('NSP2-SALARY', ?, '2025-01', 'Salary', 1000, 0, 0, 'Pending'),
           ('NSP2-HONORARIUM', ?, '2025-02', 'Honorarium', 500, 0, 0, 'Pending')
    ON DUPLICATE KEY UPDATE faculty_payment_id = faculty_payment_id`, [faculty, otherFaculty]);
  await connection.execute(`INSERT INTO activity_history
    (source, actor_id, actor_name, activity_type, activity_timestamp, target_type, target_id)
    SELECT 'Admin', ?, 'Northstar Demo Admin', 'Practice workspace seeded', UTC_TIMESTAMP(), 'Demo', 'NSP2'
    WHERE NOT EXISTS (SELECT 1 FROM activity_history WHERE target_type = 'Demo' AND target_id = 'NSP2'
      AND activity_type = 'Practice workspace seeded')`, [admin]);
}

async function seedDemoAccounts(connection, { phase2 = false } = {}) {
  if (phase2) {
    const schema = await portalSchema(connection);
    if (!schema.courseAvailability || !schema.invoices || !schema.sectionTerms || !schema.enrollmentDrops) {
      throw new Error("Apply both Northstar upgrades to the selected demo database first.");
    }
  }
  const requested = phase2 ? [
    ...demos,
    { ...demos[0], id: "NSP2-STUDENT", name: "Northstar Practice Student" },
    { ...demos[1], id: "NSP2-FACULTY", name: "Northstar Practice Faculty" },
  ] : demos;
  const output = [];
  await connection.beginTransaction();
  try {
    for (const demo of requested) {
      const id = await reserveId(connection, demo);
      if (!phase2 && demo.role === "Faculty") await assignDemoSection(connection, id);
      output.push({ id, role: demo.role });
    }
    if (phase2) await seedPracticeRecords(connection, output);
    await connection.commit();
    return output;
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

async function main() {
  const db = require("./config/db");
  const connection = await db.getConnection();
  try {
    const [[{ name }]] = await connection.query("SELECT DATABASE() AS name");
    const [, , target, mode, ...extra] = process.argv;
    if (target !== name || extra.length || (mode && mode !== "--phase2")) {
      throw new Error("Pass the target database name, optionally followed by --phase2.");
    }
    console.table(await seedDemoAccounts(connection, { phase2: mode === "--phase2" }));
  } finally {
    connection.release();
    await db.end();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedDemoAccounts };
