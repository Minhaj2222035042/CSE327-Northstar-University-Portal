const assert = require("node:assert/strict");
const { createHash, randomBytes, scryptSync } = require("node:crypto");
const { once } = require("node:events");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const { test } = require("node:test");
const { TEST_DATABASE: schema, verifyTestDatabase } = require("./config/testEnv");
const { withFixture, applyMigrations } = require("./tests/helpers/testDatabase");
const { checkDatabaseIntegrity } = require("./tests/helpers/databaseIntegrity");
const { measurePortal } = require("./tests/helpers/performance");
const { checkEnrollmentRules } = require("./tests/helpers/enrollmentIntegration");
const { seedDemoAccounts } = require("./seedDemo");
const { portalSchema } = require("./portalSchema");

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
  await verifyTestDatabase(connection);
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
  await connection.query(`INSERT INTO portal_users (user_id,full_name,role,password_salt,password_hash) VALUES
    ('2026001','Original Student Login','Student','salt',REPEAT('1',128)),
    ('F001','Original Faculty Login','Faculty','salt',REPEAT('2',128)),
    ('A001','Original Admin Login','Admin','salt',REPEAT('3',128))`);
  const [accounts] = await connection.query("SELECT * FROM portal_users ORDER BY user_id");
  const [[originalEnrollment]] = await connection.query("SELECT enrollment_id, enrolled_at FROM enrollments WHERE student_id='2026001'");
  await applyMigrations(connection);
  await applyMigrations(connection);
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
  const server = app.listen(0, "localhost");
  await once(server, "listening");
  return server;
}

function stop(server) {
  return new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

async function main(connection, context) {
  const { frontendOrigin } = require("./config/env");
  let server;
  let restarted;
  let pool;
  try {
    const demo = await prepare(connection);
    await context.test("MariaDB rejects invalid records and rolls back a transaction", () => checkDatabaseIntegrity(connection));
    const app = require("./server");
    pool = require("./config/db");
    await verifyTestDatabase(pool);
    server = await start(app);
    const port = server.address().port;

    async function api(endpoint, { method = "GET", body, cookie, token, status = 200, origin } = {}) {
      const response = await fetch(`http://localhost:${port}${endpoint}`, {
        method,
        headers: {
          ...(body && { "Content-Type": "application/json" }),
          ...(cookie && { Cookie: cookie }),
          ...(token && { Authorization: `Bearer ${token}` }),
          ...(origin && { Origin: origin }),
        },
        body: body && JSON.stringify(body),
      });
      const json = await response.json();
      assert([status].flat().includes(response.status), `${method} ${endpoint}: expected ${status}, got ${response.status}: ${json.message || ""}`);
      assert.equal(json.success, response.ok);
      return { data: json, status: response.status, cookie: response.headers.get("set-cookie"), headers: response.headers };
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
    for (const [index, role] of ["Student", "Faculty", "Admin"].entries()) {
      for (const [userId, password] of [[demo[index].id, "wrong"], ["QA-UNKNOWN-ID", role + "@123"]]) {
        await api("/api/auth/login", { method: "POST", body: { userId, password, role }, status: 401 });
      }
    }
    const protectedRoutes = [
      ["POST", "/api/admin/sections"], ["PATCH", "/api/admin/sections/QA"],
      ["PUT", "/api/admin/directory/students/QA"], ["PATCH", "/api/admin/directory/faculty/QA/account"],
      ["PUT", "/api/admin/courses/QA"], ["PATCH", "/api/admin/courses/QA/availability"],
      ["PATCH", "/api/admin/student-payments/QA"], ["POST", "/api/admin/faculty-payments"],
      ["PATCH", "/api/admin/faculty-payments/QA"],
    ];
    for (const [method, endpoint] of protectedRoutes) {
      await api(endpoint, { method, body: {}, status: 401 });
      for (const cookie of [student, faculty]) await api(endpoint, { method, body: {}, cookie, status: 403 });
    }
    if (process.argv.includes("--performance")) {
      await context.test("Lightweight API and database baseline", () =>
        measurePortal(connection, api, { userId: studentId, password: "Student@123", role: "Student" }, student));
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
    const mobileLogin = (userId, password, status = 200) =>
      api("/api/auth/mobile/login", { method: "POST", body: { userId, password }, status });
    await mobileLogin(facultyId, "Faculty@123", 401);
    await mobileLogin(demo[2].id, "Admin@123", 401);
    await mobileLogin(studentId, "wrong", 401);
    const mobile = await mobileLogin(studentId, "Student@123");
    const { token } = mobile.data;
    assert.equal(mobile.cookie, null);
    assert.match(token, /^[0-9a-f]{64}$/);
    assert.equal((await api("/api/auth/me", { token })).data.user.id, studentId);
    await api("/api/auth/me", { token: "invalid", status: 401 });
    await api("/api/auth/me", { token: faculty.split("=")[1], status: 401 });
    const mobileSnapshot = async () => (await api("/api/portal", { token })).data.data;
    const recommendations = "/api/students/me/recommendations";
    await api(recommendations, { status: 401 });
    await api(recommendations, { cookie: faculty, status: 403 });
    await api(recommendations, { cookie: admin, status: 403 });
    await api(`${recommendations}?creditBudget=-1`, { token, status: 400 });
    assert.deepEqual(await mobileSnapshot(), await snapshot(student));
    assert.deepEqual(firstStudent.studentPayments.map(item => item.id), ["TEST-TUITION"]);
    assert.deepEqual(firstStudent.studentInvoices.map(item => item.id), ["TEST-INVOICE"]);
    assert.equal(firstStudent.facultyPayments.length, 0);
    const [section] = (await snapshot(faculty)).sections;
    assert(section);
    const sectionPath = `/api/sections/${section.id}`;
    await api("/api/registrations", { cookie: student, method: "POST",
      body: { sectionIds: [section.id, "zz-MISSING"] }, status: 404 });
    const [[afterRollback]] = await connection.execute("SELECT COUNT(*) AS count FROM enrollments WHERE student_id = ?", [studentId]);
    assert.equal(afterRollback.count, 0);
    await api("/api/registrations", { token, method: "POST", body: { studentId: "TEST-OTHER", sectionIds: [section.id] }, status: 403 });
    await api("/api/admin/sections", { cookie: faculty, method: "POST", body: {}, status: 403 });
    await api("/api/sections/LEGACY/grades", { cookie: faculty, method: "PUT", body: { grades: {}, publish: false }, status: 403 });
    await api("/api/registrations", { token, method: "POST", body: { sectionIds: [section.id] } });
    await api("/api/registrations", { token, method: "POST", body: { sectionIds: [section.id] }, status: 409 });
    assert((await mobileSnapshot()).sections.some(row => row.id === section.id && row.enrolled === section.enrolled + 1));
    assert((await snapshot(student)).enrollments.some(row => row.sectionId === section.id));
    assert((await snapshot(faculty)).enrollments.some(item => item.studentId === studentId));
    assert((await snapshot(admin)).enrollments.some(item => item.sectionId === section.id && item.studentId === studentId));

    const dropPath = `/api/registrations/${section.id}/drop`;
    const [[original]] = await connection.execute("SELECT enrollment_id FROM enrollments WHERE section_id = ? AND student_id = ?", [section.id, studentId]);
    await api(dropPath, { token, method: "PATCH", body: {} });
    assert(!(await snapshot(faculty)).enrollments.some(item => item.studentId === studentId));
    assert(!(await snapshot(student)).enrollments.some(item => item.sectionId === section.id));
    assert(!(await mobileSnapshot()).enrollments.some(item => item.sectionId === section.id));
    assert((await snapshot(admin)).enrollmentHistory.some(item => item.id === String(original.enrollment_id) && item.droppedAt));
    await api("/api/registrations", { cookie: student, method: "POST", body: { sectionIds: [section.id] } });
    const [[restored]] = await connection.execute("SELECT enrollment_id, dropped_at FROM enrollments WHERE section_id = ? AND student_id = ?", [section.id, studentId]);
    assert.equal(restored.enrollment_id, original.enrollment_id);
    assert.equal(restored.dropped_at, null);
    const date = "2025-01-01";
    await api(`${sectionPath}/attendance`, { cookie: faculty, method: "PUT", body: { date, marks: { [studentId]: "Present" } } });
    await api(`${sectionPath}/attendance`, { cookie: faculty, method: "PUT", body: { date, marks: { [studentId]: "Late" } } });
    assert.deepEqual((await snapshot(student)).attendance.map(item => item.marks[studentId]), ["Late"]);
    assert.deepEqual((await mobileSnapshot()).attendance.map(item => item.marks[studentId]), ["Late"]);
    const change = (await snapshot(faculty)).activityHistory.find(item =>
      item.action === "Attendance saved" && item.newValue?.[studentId] === "Late");
    assert.equal(change.actorId, facultyId);
    assert.equal(change.previousValue[studentId], "Present");
    assert.ok(Number.isFinite(Date.parse(change.timestamp)));
    await api("/api/sections/LEGACY/attendance", { cookie: faculty, method: "PUT",
      body: { date, marks: {} }, status: 403 });
    assert.deepEqual((await connection.execute(`
      SELECT m.attendance_status FROM attendance_marks m JOIN attendance_sessions s USING (attendance_id)
      WHERE s.section_id = ? AND s.session_date = ? AND m.student_id = ?`, [section.id, date, studentId]))[0],
    [{ attendance_status: "Late" }]);
    await api(`${sectionPath}/attendance`, { cookie: faculty, method: "PUT",
      body: { date: "2025-02-30", marks: { [studentId]: "Present" } }, status: 400 });
    await api(dropPath, { cookie: student, method: "PATCH", body: {}, status: 409 });
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: { [studentId]: "A" }, publish: false } });
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: { [studentId]: "Invalid grade" }, publish: false }, status: 400 });
    assert.equal((await connection.execute("SELECT grade FROM draft_grades WHERE section_id = ? AND student_id = ?", [section.id, studentId]))[0][0].grade, "A");
    assert.equal((await snapshot(student)).draftGrades.length, 0);
    assert.equal((await mobileSnapshot()).draftGrades.length, 0);
    assert.equal((await snapshot(student)).publishedGrades.length, 0);
    assert.deepEqual((await snapshot(student)).academicSummaries.map(item => [item.studentId, item.cgpa]), [[studentId, null]]);
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: { [studentId]: "A" }, publish: true } });
    assert.equal((await snapshot(student)).publishedGrades[0].grades[studentId], "A");
    assert.deepEqual((await snapshot(student)).academicSummaries.map(item => [item.studentId, item.cgpa, item.completedCredits]),
      [[studentId, 4, 3]]);
    assert.deepEqual((await mobileSnapshot()).academicSummaries, (await snapshot(student)).academicSummaries);
    assert.deepEqual((await snapshot(faculty)).academicSummaries, []);
    assert.equal((await connection.execute("SELECT grade FROM published_grades WHERE section_id = ? AND student_id = ?", [section.id, studentId]))[0][0].grade, "A");
    await api(`${sectionPath}/grades`, { cookie: faculty, method: "PUT", body: { grades: {}, publish: false }, status: 409 });

    await api("/api/admin/student-payments/TEST-TUITION", { cookie: admin, method: "PATCH", body: { status: "Verified", note: "Confirmed" } });
    assert.equal((await snapshot(student)).studentPayments[0].status, "Verified");
    assert.equal((await mobileSnapshot()).studentPayments[0].status, "Verified");
    assert.equal((await connection.execute("SELECT payment_status FROM student_payments WHERE payment_id = ?", ["TEST-TUITION"]))[0][0].payment_status, "Verified");
    await api("/api/admin/student-payments/TEST-TUITION", { cookie: admin, method: "PATCH",
      body: { status: "Verified", note: "Repeated review" }, status: 409 });
    await api("/api/admin/student-payments/PRIVATE-TUITION", { cookie: admin, method: "PATCH",
      body: { status: "Rejected", note: "Fictional rejection" } });
    const submission = { amount: "125.50", date, reference: "NORTHSTAR-TEST-REF" };
    await api("/api/students/me/payments", { cookie: faculty, method: "POST", body: submission, status: 403 });
    await api("/api/students/me/payments", { cookie: student, method: "POST", body: { ...submission, status: "Verified" }, status: 400 });
    const paymentAttempts = await Promise.all([submission, { ...submission, reference: submission.reference.toLowerCase() }]
      .map(body => api("/api/students/me/payments", { cookie: student, method: "POST", body, status: [200, 409] })));
    assert.deepEqual(paymentAttempts.map(result => result.status).sort(), [200, 409]);
    const submittedId = paymentAttempts.find(result => result.status === 200).data.paymentId;
    assert.equal((await snapshot(admin)).studentPayments.find(item => item.id === submittedId).status, "Pending");
    await api(`/api/admin/student-payments/${submittedId}`, { cookie: student, method: "PATCH", body: { status: "Verified", note: "Confirmed" }, status: 403 });
    await api(`/api/admin/student-payments/${submittedId}`, { cookie: admin, method: "PATCH", body: { status: "Verified", note: "Confirmed" } });
    assert.equal((await snapshot(student)).studentPayments.find(item => item.id === submittedId).status, "Verified");
    await api("/api/admin/directory/students/TEST-NEW", { cookie: admin, method: "PUT", body: { name: "New student" } });
    await api("/api/admin/directory/students/TEST-NEW", { cookie: admin, method: "PUT", body: { name: "Duplicate", mode: "create" }, status: 409 });
    await api("/api/admin/directory/faculty/TEST-F", { cookie: admin, method: "PUT", body: { name: "New faculty", designation: "Lecturer" } });
    const coursePath = "/api/admin/courses/TEST-RACE";
    await api(coursePath, { cookie: admin, method: "PUT", body: { title: "Bad Credit", credits: true }, status: 400 });
    await api("/api/admin/sections", { cookie: admin, method: "POST",
      body: { code: "TEST-RACE", title: "Bad Capacity", section: "1", capacity: [2] }, status: 400 });
    const courseCreates = await Promise.all(["First course", "Second course"].map(title =>
      api(coursePath, { cookie: admin, method: "PUT", body: { title, credits: 3, mode: "create" }, status: [200, 409] })));
    assert.deepEqual(courseCreates.map(result => result.status).sort(), [200, 409]);
    await api("/api/admin/courses/TEST101", { cookie: admin, method: "PUT", body: { title: "Test Course", credits: 3 } });
    const created = await api("/api/admin/sections", { cookie: admin, method: "POST",
      body: { code: "TEST101", title: "Test Course", section: "1", capacity: 1, schedule: "Mon 9 AM", room: "A1" } });
    const createdId = created.data.sectionId;
    await api(`/api/admin/sections/${createdId}`, { cookie: admin, method: "PATCH", body: { facultyId } });
    assert.equal((await connection.execute("SELECT faculty_id FROM sections WHERE section_id = ?", [createdId]))[0][0].faculty_id, facultyId);
    assert((await snapshot(faculty)).sections.some(item => item.id === createdId && item.room === "A1"));
    const availabilityPath = "/api/admin/courses/TEST101/availability";
    await api(availabilityPath, { cookie: admin, method: "PATCH", body: { active: false } });
    assert(!(await snapshot(student)).courses.some(course => course.code === "TEST101"));
    assert(!(await api("/api/sections")).data.sections.some(item => item.section_id === createdId));
    await api("/api/registrations", { cookie: admin, method: "POST", body: { studentId: "TEST-NEW", sectionIds: [createdId] }, status: 409 });
    await api(availabilityPath, { cookie: admin, method: "PATCH", body: { active: true } });
    assert((await snapshot(student)).sections.some(item => item.id === createdId && item.enrolled === 0));
    const race = await Promise.all(["TEST-NEW", "TEST-OTHER"].map(id =>
      api("/api/registrations", { cookie: admin, method: "POST", body: { studentId: id, sectionIds: [createdId] }, status: [200, 409] })));
    assert.deepEqual(race.map(result => result.status).sort(), [200, 409]);
    assert.match(race.find(result => result.status === 409).data.message, /Section is full/);
    const [[seat]] = await connection.execute("SELECT COUNT(*) AS count FROM enrollments WHERE section_id = ? AND dropped_at IS NULL", [createdId]);
    assert.equal(seat.count, 1);
    const sectionChange = { id: createdId, code: "TEST101", title: "Test Course", section: "1" };
    await api("/api/admin/sections", { cookie: admin, method: "POST", body: { ...sectionChange, capacity: 2 } });
    const waitingStudent = ["TEST-NEW", "TEST-OTHER"][race.findIndex(result => result.status === 409)];
    const resizeRace = await Promise.all([
      api("/api/admin/sections", { cookie: admin, method: "POST", body: { ...sectionChange, capacity: 1 }, status: [200, 409] }),
      api("/api/registrations", { cookie: admin, method: "POST", body: { studentId: waitingStudent, sectionIds: [createdId] }, status: [200, 409] }),
    ]);
    assert.deepEqual(resizeRace.map(result => result.status).sort(), [200, 409]);
    const [[{ capacity, count, schedule }]] = await connection.execute(`
      SELECT capacity, schedule_text AS schedule,
             (SELECT COUNT(*) FROM enrollments e WHERE e.section_id = s.section_id AND dropped_at IS NULL) AS count
      FROM sections s WHERE section_id = ?`, [createdId]);
    assert.equal(count, capacity);
    assert.equal(schedule, "Mon 9 AM");
    const payroll = await api("/api/admin/faculty-payments", { cookie: admin, method: "POST",
      body: { facultyId, month: "2025-01", type: "Honorarium", basic: "1000", allowance: "0", deduction: "0" } });
    const payment = payroll.data.paymentId;
    await api("/api/admin/faculty-payments", { cookie: admin, method: "POST",
      body: { facultyId, month: "2025-01", type: "Honorarium", basic: "1000", allowance: "0", deduction: "0" }, status: 409 });
    await api(`/api/admin/faculty-payments/${payment}`, { cookie: admin, method: "PATCH", body: { date, reference: "PAYROLL-TEST" } });
    assert((await snapshot(faculty)).facultyPayments.some(item => item.id === payment && item.status === "Paid"));
    assert.equal((await connection.execute("SELECT payment_status FROM faculty_payments WHERE faculty_payment_id = ?", [payment]))[0][0].payment_status, "Paid");
    const activity = (await snapshot(admin)).activityHistory.find(item =>
      item.actorId === demo[2].id && item.action === "Payment verified");
    assert.equal(activity.actorRole, "Admin");
    assert.ok(Number.isFinite(Date.parse(activity.timestamp)));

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
    assert.deepEqual((await mobileSnapshot()).publishedGrades, (await snapshot(student)).publishedGrades);
    assert.deepEqual((await api(recommendations, { token })).data, (await api(recommendations, { cookie: student })).data);
    await api("/api/auth/logout", { token, method: "POST" });
    await api("/api/auth/me", { token, status: 401 });
    const expiredMobile = (await mobileLogin(studentId, "Student@123")).data.token;
    await connection.execute("UPDATE portal_sessions SET expires_at = '2000-01-01' WHERE token_hash = ?",
      [createHash("sha256").update(`mobile:${expiredMobile}`).digest("hex")]);
    await api("/api/auth/me", { token: expiredMobile, status: 401 });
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
    await context.test("Prerequisites and timetable conflicts protect transactional enrollment", async () => {
      const practiceStudent = (await api("/api/auth/login", {
        method: "POST", body: { userId: practice[3].id, password: "Student@123", role: "Student" },
      })).cookie.split(";")[0];
      await checkEnrollmentRules(connection, api, practiceStudent, practice[3].id, admin);
      const practiceToken = (await mobileLogin(practice[3].id, "Student@123")).data.token;
      const options = { token: practiceToken };
      assert((await api(recommendations, options)).data.recommendations.some(item => item.code === "QA130"));
      assert((await api("/api/portal", options)).data.data.courses.some(item => item.code === "QA130"));
      await api("/api/admin/courses/QA130/availability", { cookie: admin, method: "PATCH", body: { active: false } });
      assert(!(await api(recommendations, options)).data.recommendations.some(item => item.code === "QA130"));
      assert(!(await api("/api/portal", options)).data.data.courses.some(item => item.code === "QA130"));
    });
    console.log("Passed both migrations twice, preservation, demo login and repeatable fixtures, role checks, profile edits, account status, course availability, registration race and history, academics, payment submission and duplicate protection, auditing and restart checks.");
  } finally {
    if (server) await stop(server);
    if (restarted && restarted.exitCode === null && restarted.signalCode === null) {
      const exited = once(restarted, "exit");
      restarted.kill();
      await exited;
    }
    if (pool) await pool.end();
  }
}

process.env.NODE_ENV = "test";
test("MySQL-backed HTTP, migration, persistence and cross-actor workflows", { timeout: 90000 }, async context => {
  await withFixture(connection => main(connection, context), { migrate: !legacyMode });
});
