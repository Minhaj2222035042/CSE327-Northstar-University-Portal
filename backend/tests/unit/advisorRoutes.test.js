const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const app = require("../../server");
const db = require("../../config/db");
const gemini = require("../../gemini");

test("advisor requires a student session, scopes SQL and serves every route without Gemini", async t => {
  let role = "Faculty";
  t.mock.method(db, "query", async () => [[]]);
  t.mock.method(db, "execute", async (sql, values) => {
    if (sql.includes("portal_sessions")) return [[{ id: "fictional", role }]];
    if (sql.includes("INSERT INTO activity_history")) {
      assert.equal(values[0],"Student");
      assert.doesNotMatch(JSON.stringify(values),/Private exam question/);
      return [{}];
    }
    assert.deepEqual(values, ["fictional"]);
    return [[{ code: "QA", grade: "B", credits: 3, sessions: 1, attended: 1 }]];
  });
  const strategy = t.mock.method(gemini, "strategy", async () => null);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const token = "a".repeat(64);
  async function call(path, body, status = 200, headers = { Cookie: "northstar_session=" + token }) {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/student/ai/" + path, {
      method: body ? "POST" : "GET", body: JSON.stringify(body),
      headers: { ...headers, "Content-Type": "application/json" }
    });
    assert.equal(response.status, status);
    return response.json();
  }
  await call("analysis", undefined, 401, {});
  await call("analysis", undefined, 403);
  role = "Admin";
  await call("analysis", undefined, 403);
  role = "Student";
  assert.equal((await call("analysis", undefined, 200, { Authorization: "Bearer " + token })).cgpa, "3.00");
  assert.equal((await call("target-cgpa", { target: 3.5, credits: 3 })).requiredGpa, 4);
  await call("target-cgpa", { target: 4, credits: 0 }, 400);
  assert.equal(strategy.mock.callCount(), 0);
  for (const path of ["suggestions", "study-plan", "chat"]) {
    const result = await call(path, { message: "Private exam question", studentId: "another" });
    assert.equal(result.source, "rule-based");
    assert.ok(result.local.length);
  }
  assert.deepEqual(strategy.mock.calls.map(c => c.arguments), [["suggestions"], ["plan"], ["exams"]]);
  for (let i = 0; i < 7; i++) await call("suggestions", {});
  await call("suggestions", {}, 429);
  await call("analysis");
});
