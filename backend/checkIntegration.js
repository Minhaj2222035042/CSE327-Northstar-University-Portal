const assert = require("node:assert/strict");
const { randomBytes, scryptSync } = require("node:crypto");
const { once } = require("node:events");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { database, frontendOrigin } = require("./config/env");
const { seedDemoAccounts } = require("./seedDemo");
const { portalSchema } = require("./portalSchema");

const schema = `northstar_test_${Date.now()}_${randomBytes(3).toString("hex")}`;
const source = database.database;
const legacyMode = process.argv.includes("--legacy");

async function legacyAccounts(connection) {
  const { enrollmentDrops, sectionTerms, advisorRules, invoices } = await portalSchema(connection);
  assert(!enrollmentDrops && !sectionTerms && !advisorRules && !invoices,
    "The legacy check needs the pre-upgrade starter schema.");
  const accounts = [
    { id: "2026001", role: "Student", password: "Student@123" },
    { id: "F001", role: "Faculty", password: "Faculty@123" },
    { id: "A001", role: "Admin", password: "Admin@123" },
    { id: "TEST-OTHER", role: "Student", password: "Student@123" },
    { id: "TEST-NOPROFILE", role: "Student", password: "Student@123" },
  ];
  for (const { id, role, password } of accounts) {
    const salt = randomBytes(16).toString("hex");
    await connection.execute(`
      INSERT INTO portal_users (user_id, full_name, role, password_salt, password_hash) VALUES (?, ?, ?, ?, ?)`,
      [id, `Test ${role} ${id}`, role, salt, scryptSync(password, salt, 64).toString("hex")]);
  }
  return accounts.slice(0, 3);
}

async function prepare(connection) {
  const [tables] = await connection.execute(`
    SELECT TABLE_NAME AS name, TABLE_TYPE AS type
    FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_TYPE, TABLE_NAME`, [source]);
  assert(tables.some(row => row.name === "students"), "Starter schema is missing students.");
  await connection.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  console.log(`Separate test database: ${schema}`);
  await connection.changeUser({ database: schema });
  await connection.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const item of tables) {
    const kind = item.type === "VIEW" ? "VIEW" : "TABLE";
    const [rows] = await connection.query(`SHOW CREATE ${kind} ??.??`, [source, item.name]);
    const create = rows[0][`Create ${item.type === "VIEW" ? "View" : "Table"}`];
    await connection.query(create.replaceAll("`" + source + "`.", "`" + schema + "`."));
  }
  await connection.query("SET FOREIGN_KEY_CHECKS = 1");

  await connection.query("INSERT INTO students (student_id, full_name) VALUES ('2026001','Original student'),('TEST-OTHER','Other student')");
  await connection.query("INSERT INTO faculty (faculty_id, full_name) VALUES ('F001','Original faculty')");
  await connection.query("INSERT INTO courses (course_code, course_title, credits) VALUES ('CSE327','Software Engineering',3)");
  await connection.query("INSERT INTO sections (section_id, course_code, section_number, faculty_id, capacity) VALUES ('LEGACY','CSE327','1','F001',20)");
  await connection.query("INSERT INTO enrollments (student_id, section_id) VALUES ('2026001','LEGACY')");
  const [[hasAccounts]] = await connection.execute(`
    SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'portal_users'`);
  if (legacyMode) {
    assert(hasAccounts, "The legacy check needs the existing account tables.");
    return legacyAccounts(connection);
  }
  const migration = readFileSync(path.join(__dirname, "../database/northstar_upgrade.sql"), "utf8");
  assert(!/^\s*USE\b/im.test(migration));
  if (!hasAccounts) await connection.query(migration);
  await connection.query(`INSERT INTO portal_users (user_id,full_name,role,password_salt,password_hash) VALUES
    ('2026001','Original Student Login','Student','salt',REPEAT('1',128)),
    ('F001','Original Faculty Login','Faculty','salt',REPEAT('2',128)),
    ('A001','Original Admin Login','Admin','salt',REPEAT('3',128))`);
  const [accounts] = await connection.query("SELECT * FROM portal_users ORDER BY user_id");
  const [[originalEnrollment]] = await connection.query("SELECT enrollment_id, enrolled_at FROM enrollments WHERE student_id='2026001'");
  await connection.query(migration);
  await connection.query(migration);
  const phase2 = readFileSync(path.join(__dirname, "../database/northstar_phase2_upgrade.sql"), "utf8");
  assert(!/^\s*USE\b/im.test(phase2));
  await connection.query(phase2);
  await connection.query(phase2);
  assert.deepEqual((await connection.query("SELECT * FROM portal_users ORDER BY user_id"))[0], accounts);
  assert.deepEqual((await connection.query("SELECT enrollment_id, enrolled_at FROM enrollments WHERE student_id='2026001'"))[0][0], originalEnrollment);

  const demo = await seedDemoAccounts(connection);
  assert.deepEqual(demo.map(actor => actor.id), ["2026001-DEMO", "F001-DEMO", "A001-DEMO"]);
  assert.deepEqual(await seedDemoAccounts(connection), demo);
  await connection.query(`
    INSERT INTO student_payments (payment_id,student_id,amount,payment_date,transaction_reference,payment_status)
    VALUES ('TEST-TUITION','2026001-DEMO',1000,'2026-01-01','TUITION-TEST','Pending'),
           ('PRIVATE-TUITION','TEST-OTHER',500,'2026-01-01','PRIVATE','Pending')`);
  await connection.query(`
    INSERT INTO student_invoices (invoice_id,student_id,invoice_description,amount)
    VALUES ('TEST-INVOICE','2026001-DEMO','Test tuition invoice',1000),
           ('PRIVATE-INVOICE','TEST-OTHER','Another student invoice',500)`);
  return demo;
}

async function start(app) {
  const server = app.listen(Number(process.env.NORTHSTAR_TEST_PORT || 0));
  await once(server, "listening");
  return server;
}

function stop(server) {
  return new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

async function main() {
  assert(!source.startsWith("northstar_test_"), "Use the starter database as the read-only schema source.");
  const connection = await mysql.createConnection({ ...database, multipleStatements: true, dateStrings: true });
  let server;
  let restarted;
  let pool;
  try {
    const demo = await prepare(connection);
    process.env.DB_NAME = schema;
    delete require.cache[require.resolve("./config/env")];
    const app = require("./server");
    pool = require("./config/db");
    assert.equal((await pool.query("SELECT DATABASE() AS name"))[0][0].name, schema);
    server = await start(app);
    const port = server.address().port;

    async function api(endpoint, { method = "GET", body, cookie, status = 200, origin } = {}) {
      const response = await fetch(`http://localhost:${port}${endpoint}`, {
        method,
        headers: {
          ...(body && { "Content-Type": "application/json" }),
          ...(cookie && { Cookie: cookie }),
          ...(origin && { Origin: origin }),
        },
        body: body && JSON.stringify(body),
      });
      const json = await response.json();
      assert.equal(response.status, status, `${method} ${endpoint}: ${JSON.stringify(json)}`);
      return { data: json, cookie: response.headers.get("set-cookie"), headers: response.headers };
    }

    async function signIn(index, password, role) {
      const result = await api("/api/auth/login", { method: "POST", origin: frontendOrigin,
        body: { userId: demo[index].id, password, role } });
      assert.equal(result.data.user.role, role);
      assert.equal(result.headers.get("access-control-allow-origin"), frontendOrigin);
      assert.match(result.cookie, /HttpOnly/i);
      assert.match(result.cookie, /SameSite=Lax/i);
      return result.cookie.split(";")[0];
    }

    const snapshot = async cookie => (await api("/api/portal", { cookie })).data.data;
    assert.match((await api("/")).data.message, /backend is running/);
    assert.equal((await api("/api/health")).data.database, schema);
    await api("/api/sections");
    await api("/api/portal", { status: 401 });
    await api("/api/auth/me", { status: 401 });
    await api("/api/auth/login", { method: "POST", body: { userId: demo[0].id, password: "wrong", role: "Student" }, status: 401 });
    await api("/api/auth/login", { method: "POST", body: { userId: demo[0].id, password: "Student@123", role: "Admin" }, status: 401 });
    await api("/api/auth/login", { method: "POST", origin: "http://example.invalid", body: { userId: demo[0].id }, status: 403 });

    let student = await signIn(0, "Student@123", "Student");
    const faculty = await signIn(1, "Faculty@123", "Faculty");
    const admin = await signIn(2, "Admin@123", "Admin");
    const studentId = demo[0].id;
    const facultyId = demo[1].id;
    assert.equal((await api("/api/auth/me", { cookie: student })).data.user.id, studentId);
    const firstStudent = await snapshot(student);
    assert.deepEqual(firstStudent.students.map(item => item.id), [studentId]);
    if (legacyMode) {
      const firstFaculty = await snapshot(faculty);
      const firstAdmin = await snapshot(admin);
      assert.deepEqual(firstStudent.enrollments.map(item => item.sectionId), ["LEGACY"]);
      assert.equal(firstStudent.sections[0].semester, null);
      assert.deepEqual(firstStudent.advisorRules, []);
      assert.deepEqual(firstStudent.studentInvoices, []);
      assert.deepEqual(firstFaculty.students.map(item => item.id), [studentId]);
      assert.equal(firstAdmin.enrollments.length, 1);
      await api("/api/auth/login", { method: "POST", status: 403,
        body: { userId: "TEST-NOPROFILE", password: "Student@123", role: "Student" } });
      const other = (await api("/api/auth/login", { method: "POST",
        body: { userId: "TEST-OTHER", password: "Student@123", role: "Student" } })).cookie.split(";")[0];
      const empty = await snapshot(other);
      assert.deepEqual(empty.enrollments, []);
      assert.deepEqual(empty.attendance, []);
      assert.deepEqual(empty.publishedGrades, []);
      assert.deepEqual(empty.studentPayments, []);
      await api("/api/registrations", { cookie: other, method: "POST", body: { sectionIds: ["LEGACY"] } });
      await api("/api/registrations", { cookie: other, method: "POST", body: { sectionIds: ["LEGACY"] }, status: 409 });
      assert.equal((await snapshot(faculty)).enrollments.length, 2);
      await api("/api/registrations/LEGACY/drop", { cookie: other, method: "PATCH", body: {}, status: 409 });
      assert.equal((await snapshot(faculty)).enrollments.length, 2);
      await api("/api/sections/LEGACY/attendance", { cookie: faculty, method: "PUT",
        body: { date: "2025-01-01", marks: { "2026001": "Present", "TEST-OTHER": "Late" } } });
      await api("/api/sections/LEGACY/grades", { cookie: faculty, method: "PUT",
        body: { publish: false, grades: { "2026001": "A" } } });
      await api("/api/sections/LEGACY/grades", { cookie: faculty, method: "PUT",
        body: { publish: false, grades: { "TEST-OTHER": "B" } } });
      assert.deepEqual((await snapshot(admin)).draftGrades[0].grades, { "2026001": "A", "TEST-OTHER": "B" });
      assert.equal((await snapshot(student)).draftGrades.length, 0);
      await api("/api/sections/LEGACY/grades", { cookie: faculty, method: "PUT",
        body: { publish: true, grades: { "2026001": "A", "TEST-OTHER": "B" } } });
      assert.equal((await snapshot(student)).publishedGrades[0].grades[studentId], "A");
      await api("/api/admin/sections", { cookie: admin, method: "POST",
        body: { code: "NEW101", title: "New course", section: "1", capacity: 10 } });
      await api("/api/auth/logout", { cookie: other, method: "POST" });
      await api("/api/auth/me", { cookie: other, status: 401 });
      console.log("Passed all three logins and dashboards before upgrade, empty records, missing profile, enrollment, drop guard, attendance, grades and Admin section creation.");
      return;
    }
    await api("/api/profiles/me", { cookie: student, method: "PATCH", body: { department: "Unauthorized" }, status: 400 });
    await api("/api/profiles/me", { cookie: student, method: "PATCH", body: { email: "invalid" }, status: 400 });
    await api("/api/profiles/me", { cookie: student, method: "PATCH", body: { email: "student@example.test", phone: "+880 1234" } });
    await api("/api/profiles/me", { cookie: faculty, method: "PATCH", body: { email: "faculty@example.test" } });
    assert.equal((await snapshot(student)).students[0].email, "student@example.test");
    assert.equal((await snapshot(faculty)).faculty[0].email, "faculty@example.test");
    assert(!(await snapshot(faculty)).students.some(profile => Object.hasOwn(profile, "email")));
    assert(!(await snapshot(student)).faculty.some(profile => Object.hasOwn(profile, "email")));
    const statusPath = `/api/admin/directory/students/${studentId}/account`;
    await api(statusPath, { cookie: student, method: "PATCH", body: { active: false }, status: 403 });
    await api(statusPath, { cookie: admin, method: "PATCH", body: { active: false } });
    await api("/api/auth/me", { cookie: student, status: 401 });
    await api("/api/auth/login", { method: "POST", body: { userId: studentId, password: "Student@123" }, status: 401 });
    assert.equal((await snapshot(admin)).students.find(item => item.id === studentId).accountActive, false);
    await api(statusPath, { cookie: admin, method: "PATCH", body: { active: true } });
    await api("/api/auth/me", { cookie: student, status: 401 });
    student = await signIn(0, "Student@123", "Student");
    assert.deepEqual(firstStudent.studentPayments.map(item => item.id), ["TEST-TUITION"]);
    assert.deepEqual(firstStudent.studentInvoices.map(item => item.id), ["TEST-INVOICE"]);
    assert.equal(firstStudent.facultyPayments.length, 0);
    const [section] = (await snapshot(faculty)).sections;
    assert(section);
    const sectionPath = `/api/sections/${section.id}`;
    await api("/api/registrations", { cookie: student, method: "POST", body: { studentId: "TEST-OTHER", sectionIds: [section.id] }, status: 403 });
    await api("/api/admin/sections", { cookie: faculty, method: "POST", body: {}, status: 403 });
    await api("/api/sections/LEGACY/grades", { cookie: faculty, method: "PUT", body: { grades: {}, publish: false }, status: 403 });
    await api("/api/registrations", { cookie: student, method: "POST", body: { sectionIds: [section.id] } });
    await api("/api/registrations", { cookie: student, method: "POST", body: { sectionIds: [section.id] }, status: 409 });
    assert((await snapshot(faculty)).enrollments.some(item => item.studentId === studentId));
    assert((await snapshot(admin)).enrollments.some(item => item.sectionId === section.id && item.studentId === studentId));

    const dropPath = `/api/registrations/${section.id}/drop`;
    const [[original]] = await connection.execute("SELECT enrollment_id FROM enrollments WHERE section_id = ? AND student_id = ?", [section.id, studentId]);
    await api(dropPath, { cookie: student, method: "PATCH", body: {} });
    assert(!(await snapshot(faculty)).enrollments.some(item => item.studentId === studentId));
    assert(!(await snapshot(student)).enrollments.some(item => item.sectionId === section.id));
    assert((await snapshot(admin)).enrollmentHistory.some(item => item.id === String(original.enrollment_id) && item.droppedAt));
    await api("/api/registrations", { cookie: student, method: "POST", body: { sectionIds: [section.id] } });
    const [[restored]] = await connection.execute("SELECT enrollment_id, dropped_at FROM enrollments WHERE section_id = ? AND student_id = ?", [section.id, studentId]);
    assert.equal(restored.enrollment_id, original.enrollment_id);
    assert.equal(restored.dropped_at, null);
    const date = "2025-01-01";
    await api(`${sectionPath}/attendance`, { cookie: faculty, method: "PUT", body: { date, marks: { [studentId]: "Present" } } });
    await api(`${sectionPath}/attendance`, { cookie: faculty, method: "PUT", body: { date, marks: { [studentId]: "Late" } } });
    assert.deepEqual((await snapshot(student)).attendance.map(item => item.marks[studentId]), ["Late"]);
    await api(dropPath, { cookie: student, method: "PATCH", body: {}, status: 409 });
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: { [studentId]: "A" }, publish: false } });
    assert.equal((await snapshot(student)).draftGrades.length, 0);
    assert.equal((await snapshot(student)).publishedGrades.length, 0);
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: { [studentId]: "A" }, publish: true } });
    assert.equal((await snapshot(student)).publishedGrades[0].grades[studentId], "A");
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: {}, publish: false }, status: 409 });

    await api("/api/admin/student-payments/TEST-TUITION", { cookie: admin, method: "PATCH", body: { status: "Verified", note: "Confirmed" } });
    assert.equal((await snapshot(student)).studentPayments[0].status, "Verified");
    const submission = { amount: "125.50", date, reference: "NORTHSTAR-TEST-REF" };
    await api("/api/students/me/payments", { cookie: faculty, method: "POST", body: submission, status: 403 });
    await api("/api/students/me/payments", { cookie: student, method: "POST", body: { ...submission, status: "Verified" }, status: 400 });
    const paymentAttempts = await Promise.allSettled([submission, { ...submission, reference: submission.reference.toLowerCase() }]
      .map(body => api("/api/students/me/payments", { cookie: student, method: "POST", body })));
    assert.equal(paymentAttempts.filter(result => result.status === "fulfilled").length, 1);
    const submittedId = paymentAttempts.find(result => result.status === "fulfilled").value.data.paymentId;
    assert.equal((await snapshot(admin)).studentPayments.find(item => item.id === submittedId).status, "Pending");
    await api(`/api/admin/student-payments/${submittedId}`, { cookie: student, method: "PATCH", body: { status: "Verified", note: "Confirmed" }, status: 403 });
    await api(`/api/admin/student-payments/${submittedId}`, { cookie: admin, method: "PATCH", body: { status: "Verified", note: "Confirmed" } });
    assert.equal((await snapshot(student)).studentPayments.find(item => item.id === submittedId).status, "Verified");
    await api("/api/admin/directory/students/TEST-NEW", { cookie: admin, method: "PUT", body: { name: "New student" } });
    await api("/api/admin/directory/students/TEST-NEW", { cookie: admin, method: "PUT", body: { name: "Duplicate", mode: "create" }, status: 409 });
    await api("/api/admin/directory/faculty/TEST-F", { cookie: admin, method: "PUT", body: { name: "New faculty", designation: "Lecturer" } });
    await api("/api/admin/courses/TEST101", { cookie: admin, method: "PUT", body: { title: "Test Course", credits: 3 } });
    const created = await api("/api/admin/sections", { cookie: admin, method: "POST",
      body: { code: "TEST101", title: "Test Course", section: "1", capacity: 1, schedule: "Mon 9 AM", room: "A1" } });
    const createdId = created.data.sectionId;
    await api(`/api/admin/sections/${createdId}`, { cookie: admin, method: "PATCH", body: { facultyId } });
    assert((await snapshot(faculty)).sections.some(item => item.id === createdId && item.room === "A1"));
    const availabilityPath = "/api/admin/courses/TEST101/availability";
    await api(availabilityPath, { cookie: admin, method: "PATCH", body: { active: false } });
    assert(!(await snapshot(student)).courses.some(course => course.code === "TEST101"));
    assert(!(await api("/api/sections")).data.sections.some(item => item.section_id === createdId));
    await api("/api/registrations", { cookie: admin, method: "POST", body: { studentId: "TEST-NEW", sectionIds: [createdId] }, status: 409 });
    await api(availabilityPath, { cookie: admin, method: "PATCH", body: { active: true } });
    assert((await snapshot(student)).sections.some(item => item.id === createdId && item.enrolled === 0));
    const race = await Promise.allSettled(["TEST-NEW", "TEST-OTHER"].map(id =>
      api("/api/registrations", { cookie: admin, method: "POST", body: { studentId: id, sectionIds: [createdId] } })));
    assert.equal(race.filter(result => result.status === "fulfilled").length, 1);
    assert.match(race.find(result => result.status === "rejected").reason.message, /Section is full/);
    const payroll = await api("/api/admin/faculty-payments", { cookie: admin, method: "POST",
      body: { facultyId, month: "2025-01", type: "Honorarium", basic: "1000", allowance: "0", deduction: "0" } });
    const payment = payroll.data.paymentId;
    await api("/api/admin/faculty-payments", { cookie: admin, method: "POST",
      body: { facultyId, month: "2025-01", type: "Honorarium", basic: "1000", allowance: "0", deduction: "0" }, status: 409 });
    await api(`/api/admin/faculty-payments/${payment}`, { cookie: admin, method: "PATCH", body: { date, reference: "PAYROLL-TEST" } });
    assert((await snapshot(faculty)).facultyPayments.some(item => item.id === payment && item.status === "Paid"));
    assert((await snapshot(admin)).activityHistory.some(item => item.actorId === demo[2].id && item.action === "Payment verified"));

    await stop(server);
    server = undefined;
    restarted = spawn(process.execPath, [path.join(__dirname, "server.js")], {
      env: { ...process.env, DB_NAME: schema, PORT: String(port) },
      stdio: "inherit",
      windowsHide: true,
    });
    let healthy = false;
    for (let attempt = 0; attempt < 50 && !healthy; attempt++) {
      const result = await fetch(`http://localhost:${port}/api/health`).catch(() => null);
      if (result?.ok) {
        assert.equal((await result.json()).database, schema);
        healthy = true;
      } else {
        await delay(100);
      }
    }
    assert(healthy, "Restarted backend did not connect to the test database.");
    assert.equal((await api("/api/auth/me", { cookie: student })).data.user.id, studentId);
    assert.equal((await snapshot(student)).publishedGrades[0].grades[studentId], "A");
    await api("/api/auth/logout", { cookie: student, method: "POST" });
    await api("/api/auth/me", { cookie: student, status: 401 });
    await connection.execute("UPDATE portal_sessions SET expires_at = '2000-01-01' WHERE user_id = ?", [facultyId]);
    await api("/api/auth/me", { cookie: faculty, status: 401 });
    const practice = await seedDemoAccounts(connection, { phase2: true });
    assert.equal(practice.length, 5);
    assert.deepEqual(await seedDemoAccounts(connection, { phase2: true }), practice);
    const [[fixtures]] = await connection.query(`
      SELECT (SELECT COUNT(*) FROM sections WHERE section_id LIKE 'NSP2-%') AS sections,
             (SELECT COUNT(*) FROM enrollments WHERE section_id LIKE 'NSP2-%') AS enrollments,
             (SELECT COUNT(*) FROM activity_history WHERE target_type = 'Demo' AND target_id = 'NSP2') AS activities`);
    assert.deepEqual(fixtures, { sections: 3, enrollments: 4, activities: 1 });
    console.log("Passed both migrations twice, preservation, demo login and repeatable fixtures, role checks, profile edits, account status, course availability, registration race and history, academics, payment submission and duplicate protection, auditing and restart checks.");
  } finally {
    if (server) await stop(server);
    if (restarted && restarted.exitCode === null && restarted.signalCode === null) {
      const exited = once(restarted, "exit");
      restarted.kill();
      await exited;
    }
    if (pool) await pool.end();
    await connection.end();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
