const assert = require("node:assert/strict");

async function checkEnrollmentRules(connection, api, student, studentId, admin) {
  const sections = [
    ["QA-PRE", "QA100", null, "Earlier term"],
    ["QA-TARGET", "QA110", "Sun / Tue 10:00-11:30", "Rules term"],
    ["QA-CLASH", "QA120", "Tuesday 11:00-12:00", "Rules term"],
    ["QA-ADJ", "QA130", "Tuesday 11:30-12:30", "Rules term"],
    ["QA-OTHER-TERM", "QA140", "Tue 10:00-11:30", "Other term"],
  ];
  for (const [id, code, schedule, term] of sections) {
    await connection.execute("INSERT INTO courses (course_code, course_title, credits) VALUES (?, ?, 3)", [code, code]);
    await connection.execute(`
      INSERT INTO sections (section_id, course_code, section_number, capacity, schedule_text, semester)
      VALUES (?, ?, '1', 10, ?, ?)`, [id, code, schedule, term]);
  }
  await connection.execute("INSERT INTO advisor_rules VALUES (?, ?, ?)", ["QA110", "QA100", "Fictional prerequisite"]);
  await connection.execute("INSERT INTO draft_grades (section_id, student_id, grade) VALUES (?, ?, 'A')", ["QA-PRE", studentId]);

  const register = (sectionIds, status = 200, cookie = admin, body = {}) => api("/api/registrations", {
    method: "POST", cookie, status, body: { studentId, sectionIds, ...body },
  });
  await register(["QA-TARGET"],403,student);
  const blocked = await register(["QA-TARGET"], 409);
  assert.match(blocked.data.message, /Missing prerequisite: QA100/);
  assert.match((await register(["QA-TARGET"], 409, admin, { studentId })).data.message, /Missing prerequisite/);

  await connection.execute(`
    INSERT INTO published_grades (section_id, student_id, grade, semester, published_at)
    VALUES (?, ?, 'F', 'Earlier term', UTC_TIMESTAMP())`, ["QA-PRE", studentId]);
  assert.match((await register(["QA-TARGET"], 409)).data.message, /Missing prerequisite/);
  await connection.execute("UPDATE published_grades SET grade = 'A' WHERE section_id = ? AND student_id = ?", ["QA-PRE", studentId]);
  await register(["QA-TARGET"]);

  assert.match((await register(["QA-CLASH"], 409)).data.message, /Schedule conflicts with QA110/);
  const clash = await register(["QA-ADJ", "QA-CLASH"], 409);
  assert.match(clash.data.message, /Schedule conflicts with QA130/);
  const [rows] = await connection.execute(
    "SELECT section_id FROM enrollments WHERE student_id = ? AND section_id IN (?, ?)", [studentId, "QA-ADJ", "QA-CLASH"]);
  assert.deepEqual(rows, []);
  await register(["QA-ADJ", "QA-OTHER-TERM"]);
  await api("/api/registrations/QA-ADJ/drop", { method: "PATCH", cookie: admin, body: {studentId} });
  await api("/api/registrations/QA-TARGET/drop", { method: "PATCH", cookie: admin, body: {studentId} });
  await register(["QA-CLASH"]);
  const [[saved]] = await connection.execute(
    "SELECT dropped_at FROM enrollments WHERE student_id = ? AND section_id = ?", [studentId, "QA-CLASH"]);
  assert.equal(saved.dropped_at, null);
  await api("/api/registrations/QA-CLASH/drop", { method: "PATCH", cookie: admin, body: {studentId} });
  const competing = await Promise.all(["QA-CLASH", "QA-TARGET"].map(id => register([id], [200, 409])));
  assert.deepEqual(competing.map(result => result.status).sort(), [200, 409]);
}

module.exports = { checkEnrollmentRules };
