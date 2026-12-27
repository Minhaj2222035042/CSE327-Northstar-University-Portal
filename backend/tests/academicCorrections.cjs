const assert = require("node:assert/strict");
const { randomBytes, createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { once } = require("node:events");
const { join } = require("node:path");
const mysql = require("mysql2/promise");
const { database } = require("../config/env");

// Opt-in integration check. Copy table definitions only. Never reset an existing schema.
async function run() {
  assert.equal(database.database, "northstar_portal_db");
  assert.ok(["localhost","127.0.0.1","::1"].includes(database.host));
  const name = "northstar_corrections_test_" + Date.now();
  const source = await mysql.createConnection(database);
  try {
    await source.query("CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", [name]);
    console.log("Isolated database:", name);
    const [tables] = await source.query("SELECT table_name t FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'");
    for (const {t} of tables) await source.query("CREATE TABLE ??.?? LIKE ??", [name,t,t]);
  } finally { await source.end(); }
  database.database = name;
  const db = require("../config/db");
  let server;
  try {
    assert.equal((await db.query("SELECT DATABASE() db"))[0][0].db, name);
    const sql = stmt => db.query(stmt);
    await sql("INSERT INTO students(student_id,full_name) VALUES ('S','Test student')");
    await sql("INSERT INTO faculty(faculty_id,full_name) VALUES ('F','Test faculty')");
    await sql("INSERT INTO courses(course_code,course_title,credits) VALUES ('QA101','Test course',3)");
    await sql("INSERT INTO academic_terms(term_order,term_code,semester,start_date,end_date,term_status) VALUES (1,'261','Spring 2026','2026-01-01','2026-04-30','Completed')");
    await sql("INSERT INTO sections(section_id,course_code,section_number,faculty_id,semester) VALUES ('SEC','QA101','1','F','Spring 2026')");
    await sql("INSERT INTO enrollments(section_id,student_id) VALUES ('SEC','S')");
    await sql("INSERT INTO published_grades(section_id,student_id,semester,grade,published_at) VALUES ('SEC','S','Spring 2026','A',NOW())");
    await sql("INSERT INTO attendance_sessions(attendance_id,section_id,session_date) VALUES (1,'SEC','2026-01-15')");
    await sql("INSERT INTO attendance_marks(attendance_id,student_id,attendance_status) VALUES (1,'S','Absent')");
    const migration = readFileSync(join(__dirname,"../../database/academic_corrections.sql"),"utf8");
    for (let i=0;i<2;i++) for (const stmt of migration.split(";")) if (stmt.trim()) await sql(stmt);
    const cookies = {};
    for (const role of ["Admin","Faculty","Student"]) {
      const token = randomBytes(32).toString("hex");
      cookies[role] = "northstar_session=" + token;
      await db.execute("INSERT INTO portal_users(user_id,full_name,role,password_salt,password_hash) VALUES (?,?,?,HEX(RANDOM_BYTES(16)),HEX(RANDOM_BYTES(64)))",[role[0],role,role]);
      await db.execute("INSERT INTO portal_sessions(token_hash,user_id,expires_at) VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 5 MINUTE)",[createHash("sha256").update(token).digest("hex"),role[0]]);
    }
    server = require("../server").listen(0,"127.0.0.1");
    await once(server,"listening");
    async function api(role,path,body,status=200) {
      const res = await fetch("http://127.0.0.1:"+server.address().port+"/api/"+path,{
        headers:{Cookie:cookies[role],"Content-Type":"application/json"},
        method:body?"POST":"GET", body:JSON.stringify(body)
      });
      const result = await res.json();
      assert.equal(res.status,status,path+" "+result.message);
      return result;
    }
    const base = "admin/sections/SEC/";
    const post = (body,status,role="Admin") => api(role,base+"corrections",{studentId:"S",reason:"Verified review",...body},status);
    const records = () => api("Admin",base+"records");
    assert.equal((await records()).roster[0].grade,"A");
    const grade = {action:"grade",expected:"A",grade:"F"};
    for(const role of ["Student","Faculty"]) await post(grade,403,role);
    await post({...grade,reason:" "},400);
    await post({...grade,grade:"X"},400);
    await post({...grade,studentId:"other"},404);
    await post(grade);
    await post(grade,409);
    const mark = {action:"attendance",expected:"Absent",mark:"Present",date:"2026-01-15"};
    await post(mark);
    await post(mark,409);
    async function verify(letter,points,credits) {
      for (const role of ["Student","Faculty","Admin"]) {
        const {data} = await api(role,"portal");
        assert.equal(data.publishedGrades[0].grades.S,letter);
        assert.equal(data.attendance[0].marks.S,"Present");
        if(role==="Faculty") continue;
        assert.equal(data.academicSummaries[0].cgpa,points);
        assert.equal(data.academicSummaries[0].completedCredits,credits);
        if(role==="Student") assert.equal(data.semesterHistory[0].gpa,points);
        const prefix = role==="Student"?"student/":"admin/students/S/";
        const row = (await api(role,prefix+"result-summary")).rows[0];
        assert.deepEqual([row.gpa,row.cgpa,row.earned],[points,points,credits]);
        assert.equal((await api(role,prefix+"attendance-summary?semester=Spring%202026")).rows[0].percentage,100);
      }
    }
    await verify("F",0,0);
    await post({action:"reopen"});
    const correction = {action:"correct",expected:"F",weights:[15,10,5,30,40],marks:[15,10,5,30,25],grade:"B"};
    await post({...correction,marks:[16,10,5,30,25]},400);
    await post(correction);
    await verify("B",3,3);
    assert.equal((await records()).roster[0].assessment.total,85);
    const [events] = await sql("SELECT * FROM activity_history WHERE activity_type LIKE '%corrected' ORDER BY activity_id");
    assert.equal(events.length,3);
    for (const e of events) {
      const d=typeof e.change_details==="string"?JSON.parse(e.change_details):e.change_details;
      assert.deepEqual([e.actor_id,e.target_id,e.section_id,d.course,d.semester,d.reason],["A","S","SEC","QA101","Spring 2026","Verified review"]);
      assert.ok(d.previousValue && d.newValue && e.activity_timestamp);
    }
    const history = (await api("Admin","admin/activities")).rows;
    assert.ok(history.some(e=>e.previousValue?.grade==="F" && e.newValue?.points===3 && e.note.includes("Verified review")));
    assert.ok(history.some(e=>e.previousValue?.status==="Absent" && e.newValue?.status==="Present"));
    await sql("CREATE TRIGGER reject_test_audit BEFORE INSERT ON activity_history FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Test audit failure'");
    await post({...mark,expected:"Present",mark:"Absent"},500);
    assert.equal((await records()).attendance[0].mark,"Present","failed audit must roll back the mark");
    console.log("Passed migration, authorization, corrections, snapshots, charts and audit checks.");
  } finally {
    if(server) server.close();
    await db.end();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
