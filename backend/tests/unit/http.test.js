const assert = require("node:assert/strict");
const { createHash, scryptSync } = require("node:crypto");
const { once } = require("node:events");
const { spawnSync } = require("node:child_process");
const { before, after, test } = require("node:test");
const { join } = require("node:path");
const app = require("../../server");
const db = require("../../config/db");
const { frontendOrigin } = require("../../config/env");
const { verifyTestDatabase } = require("../../config/testEnv");

let server;
before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
});
after(async () => {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await db.end();
});

async function request(path, options) {
  const response = await fetch("http://127.0.0.1:" + server.address().port + path, options);
  return { status: response.status, headers: response.headers, body: await response.json() };
}
function login(body) {
  return request("/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

test("root and unknown routes follow the JSON service contract", async () => {
  assert.deepEqual((await request("/")).body, { success: true, message: "Northstar University Portal backend is running." });
  assert.equal((await request("/api/missing")).status, 404);
});

test("health queries the actual connection API and reports outages without secret error text", async t => {
  t.mock.method(db, "query", async sql => {
    assert.equal(sql, "SELECT DATABASE() AS database_name");
    return [[{ database_name: "fixture" }]];
  });
  assert.equal((await request("/api/health")).body.database, "fixture");
  t.mock.restoreAll();
  t.mock.method(db, "query", async () => { throw Object.assign(new Error("private detail"), { code: "ECONNREFUSED" }); });
  t.mock.method(console, "error", () => {});
  const result = await request("/api/health");
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "ECONNREFUSED");
  assert.ok(result.body.reference);
  assert.doesNotMatch(JSON.stringify(result.body), /private detail/);
});

test("malformed JSON and unsupported login fields are rejected before SQL", async t => {
  t.mock.method(db, "execute", () => assert.fail("Invalid credentials must never reach SQL"));
  const malformed = await request("/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
  });
  assert.equal(malformed.status, 400);
  for (const credentials of [
    null, {}, { userId: [], password: "secret" }, { userId: " ", password: "secret" },
    { userId: "x".repeat(21), password: "secret" }, { userId: "QA", password: "x".repeat(257) },
    { userId: "QA", password: "secret", role: "Visitor" },
  ]) assert.equal((await login(credentials)).status, 400);
});

test("password verification issues a hashed session and serializes only public account data", async t => {
  const id = "QA-ADMIN";
  const salt = "fictional-test-salt";
  const user = { id, name: "QA Admin", role: "Admin", password_salt: salt, password_hash: scryptSync("fictional-password", salt, 64).toString("hex") };
  t.mock.method(db, "execute", async (sql, values) => {
    assert.match(sql, /WHERE user_id = \?/);
    return [[...(values[0] === id ? [user] : [])]];
  });
  let saved;
  t.mock.method(db, "getConnection", async () => ({
    beginTransaction: async () => {},
    execute: async (sql, values) => {
      if (sql.includes("FOR UPDATE")) return [[{ user_id: id }]];
      if (sql.includes("INSERT INTO activity_history")) {
        assert.deepEqual(values.slice(0,5),["Admin",id,user.name,null,"Successful login"]);
        assert.doesNotMatch(JSON.stringify(values),/password|token|salt|hash/i);
        return [{}];
      }
      saved = values;
    },
    commit: async () => {},
    release() {},
  }));
  assert.equal((await login({ userId: id, password: "wrong", role: "Admin" })).status, 401);
  assert.equal((await login({ userId: "MISSING", password: "wrong" })).status, 401);
  assert.equal((await login({ userId: id, password: "fictional-password", role: "Faculty" })).status, 401);
  const result = await login({ userId: id, password: "fictional-password", role: "Admin" });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { success: true, user: { id, name: user.name, role: "Admin" } });
  const cookie = result.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const token = cookie.match(/northstar_session=([a-f0-9]{64})/)[1];
  assert.deepEqual(saved, [createHash("sha256").update(token).digest("hex"), id]);
  assert.equal(result.headers.get("cache-control"), "no-store");
});

test("missing or malformed session cookies never reach SQL", async t => {
  t.mock.method(db, "execute", () => assert.fail("No valid session format"));
  assert.equal((await request("/api/portal")).status, 401);
  const result = await request("/api/auth/me", { headers: { Cookie: "northstar_session=invalid" } });
  assert.equal(result.status, 401);
});

test("session expiry returns 401 and clears stale cookies", async t => {
  t.mock.method(db, "execute", async sql => {
    assert.match(sql, /expires_at > UTC_TIMESTAMP\(\)/);
    return [[]];
  });
  const result = await request("/api/auth/me", { headers: { Cookie: "northstar_session=" + "a".repeat(64) } });
  assert.equal(result.status, 401);
  assert.match(result.headers.get("set-cookie"), /northstar_session=;/);
});

test("API rejects write requests from origins outside the configured frontend", async () => {
  const result = await request("/api/auth/login", { method: "POST", headers: { Origin: "http://example.invalid" } });
  assert.equal(result.status, 403);
  assert.equal(result.headers.get("access-control-allow-origin"), frontendOrigin);
});

test("unexpected server errors return 500 without exposing internal messages", async t => {
  t.mock.method(db, "execute", async () => { throw new Error("private diagnostic detail"); });
  t.mock.method(console, "error", () => {});
  const result = await request("/api/auth/me", { headers: { Cookie: "northstar_session=" + "a".repeat(64) } });
  assert.equal(result.status, 500);
  assert.equal(result.body.success, false);
  assert.ok(result.body.reference);
  assert.doesNotMatch(JSON.stringify(result.body), /private diagnostic detail/);
});

test("production cannot use default credentials and invalid ports fail at startup", () => {
  const envModule = join(__dirname, "../../config/env.js");
  const run = overrides => spawnSync(process.execPath, ["-e", "require(process.argv[1])", envModule],
    { env: { ...process.env, NODE_ENV: "production", DB_USER: "", DB_NAME: "", ...overrides }, encoding: "utf8" });
  assert.match(run({}).stderr, /Set DB_NAME and DB_USER/);
  assert.match(run({ DB_NAME: "fictional", DB_USER: "fictional", PORT: "65536" }).stderr, /valid TCP port/);
});

test("fixture guard rejects development before querying its fixture marker", async () => {
  const queries = [];
  await assert.rejects(verifyTestDatabase({ query: async sql => {
    queries.push(sql);
    return [[{ name: "northstar_portal_db" }]];
  }}), /outside the official schema test environment/);
  assert.deepEqual(queries, ["SELECT DATABASE() AS name"]);
});


test("student and faculty sessions cannot open administrative reports",async t=>{
  let role="Student";
  t.mock.method(db,"execute",async sql=>{
    assert.match(sql,/portal_sessions/);
    return [[{role,id:"QA",name:"QA User"}]];
  });
  const headers={Cookie:"northstar_session="+"a".repeat(64)};
  for(role of ["Student","Faculty"]) {
    for(const path of ["dashboard","students","faculty","students/QA/overview","faculty/QA/overview",
      "students/QA/attendance-summary","students/QA/result-summary",
      "activities","activities/summary","activities/1"]) {
      assert.equal((await request("/api/admin/"+path,{headers})).status,403);
    }
  }
});

test("admin charts scope attendance by student and semester and return complete result history", async t => {
  const headers = { Cookie: "northstar_session=" + "a".repeat(64) };
  t.mock.method(db, "query", async () => [[]]);
  t.mock.method(db, "execute", async (sql, params) => {
    if (sql.includes("portal_sessions")) return [[{ role: "Admin", id: "ADMIN", name: "Admin" }]];
    const [id, semester] = params;
    if (sql.startsWith("SELECT student_id")) return [id === "missing" ? [] : [{ id }]];
    assert.match(sql, /e.student_id=\?/);
    if (sql.includes("term_status='Completed'")) {
      return [[{ semester: "Spring 2026", grade: id === "A" ? "A" : "F", credits: 3 },
        { semester: "Summer 2026", grade: "A", credits: 3 }]];
    }
    assert.match(sql, /t.semester=\?/);
    return [semester === "Fall 2026" ? [] : [{ semester, completed: 4, absent: 0,
      present: id === "B" ? 1 : semester === "Spring 2026" ? 2 : 3 }]];
  });
  const get = path => request("/api/admin/students/" + path, { headers });
  for (const [id, term, count] of [["A","Spring",2], ["A","Summer",3], ["B","Summer",1]]) {
    const res = await get(id + "/attendance-summary?semester=" + term + "%202026");
    assert.equal(res.status, 200);
    assert.equal(res.body.rows[0].present, count);
  }
  for (const id of ["A", "B"]) {
    const res = await get(id + "/result-summary");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.rows.map(r => [r.gpa, r.cgpa]), id === "A" ? [[4,4],[4,4]] : [[0,0],[4,2]]);
  }
  assert.deepEqual((await get("A/attendance-summary?semester=Fall%202026")).body.rows, []);
  assert.equal((await get("missing/result-summary")).status, 404);
});
