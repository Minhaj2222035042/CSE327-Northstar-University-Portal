const assert = require("node:assert/strict");

async function measure(label, run) {
  await run();
  const times = [];
  for (let i = 0; i < 10; i++) {
    const start = performance.now();
    await run();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const median = (times[4] + times[5]) / 2;
  console.log(`${label}: median ${median.toFixed(2)} ms, max ${times[9].toFixed(2)} ms (10 sequential samples)`);
}

async function measurePortal(connection, api, body, cookie) {
  await measure("Student sign-in and response JSON", () => api("/api/auth/login", { method: "POST", body }));
  await measure("Student dashboard snapshot and response JSON", () => api("/api/portal", { cookie }));
  await measure("Public catalog and response JSON", () => api("/api/sections"));
  await measure("MySQL indexed section lookup", () =>
    connection.execute("SELECT section_id FROM sections WHERE section_id = ?", ["LEGACY"]));

  const courses = Array.from({ length: 500 }, (_, i) => [`TEST-LIST-${i}`, `Fictional batch course ${i}`, 3]);
  const sections = courses.map(([id]) => [id, id, "1", 20]);
  await connection.query("INSERT INTO courses (course_code, course_title, credits) VALUES ?", [courses]);
  await connection.query("INSERT INTO sections (section_id, course_code, section_number, capacity) VALUES ?", [sections]);
  await measure("Public catalog with 500 additional offerings", async () => {
    const { data } = await api("/api/sections");
    assert.equal(data.sections.filter(item => item.course_code.startsWith("TEST-LIST-")).length, 500);
  });
}

module.exports = { measurePortal };
