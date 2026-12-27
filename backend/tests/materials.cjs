/* Run with node tests/materials.cjs. All fixtures are connection-local temporary tables. */
const assert = require("node:assert/strict");
const { randomBytes, createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { once } = require("node:events");
const db = require("../config/db");

async function run() {
  const conn = await db.getConnection();
  let server, key;
  try {
    const sql = readFileSync(__dirname + "/../../database/northstar_complete_setup.sql", "utf8");
    const ddl = sql.match(/CREATE TABLE IF NOT EXISTS study_materials[^;]+/)[0]
      .replace("CREATE TABLE", "CREATE TEMPORARY TABLE").replace(/,\s+FOREIGN KEY[^,\n]+/g, "");
    await conn.query(ddl);
    await conn.query("CREATE TEMPORARY TABLE activity_history AS SELECT * FROM activity_history AS source_log WHERE 0");
    for (const definition of [
      "sections(section_id varchar(40), course_code varchar(20), section_number int, semester varchar(40), is_active int, faculty_id varchar(20))",
      "courses(course_code varchar(20), course_title varchar(80))",
      "faculty(faculty_id varchar(20), full_name varchar(80))",
      "enrollments(student_id varchar(20),section_id varchar(40), dropped_at datetime)",
      "portal_sessions(token_hash char(64),user_id varchar(20),expires_at datetime)",
      "portal_users(user_id varchar(20),full_name varchar(80),role varchar(20),is_active int)"
    ]) await conn.query("CREATE TEMPORARY TABLE " + definition + " DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    await conn.query("INSERT INTO sections VALUES ('a','CSE327',4,'Spring 2024',0,'f'),('b','CSE327',1,'Fall 2026',1,'g')");
    await conn.query("INSERT INTO faculty VALUES ('f','Teacher')");
    await conn.query("INSERT INTO courses VALUES ('CSE327','Software')");
    await conn.query("INSERT INTO enrollments VALUES ('s','a',NULL),('t','b',NULL),('d','a',NOW())");
    const headers = {};
    for (const id of ['f','g','s','t','d','mobile']) {
      const user = id === 'mobile' ? 's' : id;
      const token = randomBytes(32).toString('hex');
      const mobile = id === 'mobile';
      const hash = createHash('sha256').update((mobile ? 'mobile:' : '') + token).digest('hex');
      headers[id] = mobile ? { Authorization: 'Bearer ' + token } : { Cookie: 'northstar_session=' + token };
      await conn.query("INSERT INTO portal_users VALUES (?, 'Test', ?, 1)", [id, ['f','g'].includes(id) ? 'Faculty' : 'Student']);
      await conn.query("INSERT INTO portal_sessions VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 1 HOUR)", [hash,user]);
    }
    // Pin requests to the session with the temporary tables.
    db.execute = conn.execute.bind(conn);
    db.getConnection = async () => conn;
    const release = conn.release.bind(conn);
    conn.release = () => {};
    require('../portalSchema').portalSchema = async () => ({ enrollmentDrops: true, sectionTerms: true });
    server = require('../server').listen(0,'127.0.0.1');
    await once(server,'listening');
    async function call(user, method, path, status, body) {
      const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/materials' + path,
        { method, headers: headers[user], body });
      assert.equal(res.status,status,user + ' ' + method + path + ' got ' + res.status);
      return res;
    }
    function form(bytes, name='slides.pptx') {
      const data = new FormData();
      data.set('section_id','a');
      data.set('title','Intro');
      data.set('lecture_number','01');
      if (bytes) data.set('file',new Blob([bytes]),name);
      return data;
    }
    const slides = readFileSync(__dirname + '/../../project-Proposal2222.pptx');
    await call('g','POST','',403,form(slides));
    await call('s','POST','',403,form(slides));
    await call('f','POST','',400,form(slides,'fake.pdf'));
    await call('f','POST','',413,form(Buffer.alloc(25 * 1024 ** 2 + 1)));
    await call('f','POST','',201,form(slides));
    const list = async user => (await (await call(user,'GET','',200)).json());
    const data = await list('s');
    assert.equal(data.sections[0].semester,'Spring 2024');
    const path = '/' + data.materials[0].material_id;
    const storage = async () => (await conn.query("SELECT stored_file_name FROM study_materials"))[0][0]?.stored_file_name;
    key = await storage();
    assert.equal((await list('t')).materials.length,0);
    for (const user of ['t','d','g']) {
      await call(user,'GET',path+'/download',403);
      await call(user,'GET',path+'/preview',403);
    }
    await call('anonymous','GET',path+'/download',401);
    await call('g','DELETE',path,403);
    await call('s','DELETE',path,403);
    await call('s','PUT',path,403,form());
    for (const user of ['s','mobile','f']) {
      const res = await call(user,'GET',path+'/download',200);
      assert.ok(slides.equals(Buffer.from(await res.arrayBuffer())));
    }
    await call('f','PUT',path,200,form());
    assert.equal(await storage(),key);
    await call('f','PUT',path,400,form('bad'));
    assert.equal(await storage(),key);
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
      '2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n' +
      'xref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n' +
      'trailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n110\n%%EOF\n');
    await call('f','PUT',path,200,form(pdf,'intro.pdf'));
    const files = require('../materialFile');
    const exists = name => require('node:fs').existsSync(files.location(name));
    assert.ok(!exists(key));
    key = await storage();
    assert.ok(exists(key));
    const preview = await call('s','GET',path+'/preview',200);
    assert.equal(preview.headers.get('content-disposition'),'inline');
    assert.ok(pdf.equals(Buffer.from(await preview.arrayBuffer())));
    await files.remove(key);
    await call('s','GET',path+'/download',404);
    await call('f','PUT',path,200,form(slides));
    key = await storage();
    assert.ok(exists(key));
    await call('f','DELETE',path,200);
    assert.ok(!exists(key));
    assert.equal((await list('s')).materials.length,0);
    const [[{ total }]] = await conn.query("SELECT COUNT(*) AS total FROM activity_history WHERE target_type='Material' AND actor_id='f'");
    assert.ok(total >= 3);
    release();
    console.log("Materials API checks passed");
  } finally {
    server?.close();
    if (key) await require('../materialFile').remove(key);
    conn.destroy();
  }
}
run().finally(() => db.end());
