const test = require("node:test");
const assert = require("node:assert/strict");
const pool = require("../config/db");
const { summary } = require("../studentSummaries");

test("current section isolation and published weighted results", async () => {
  const db = await pool.getConnection();
  try {
    // Session-local tables shadow the real tables. All writes stay on this connection.
    for (const table of [
      "academic_terms(term_order int, semester varchar(40), term_status varchar(20), start_date date, end_date date)",
      "courses(course_code varchar(10),course_title varchar(40),credits int)",
      "sections(section_id int,course_code varchar(10),section_number int,faculty_id int,semester varchar(40),planned_classes int)",
      "enrollments(student_id int,section_id int,dropped_at datetime null)",
      "faculty(faculty_id int,full_name varchar(40))",
      "attendance_sessions(attendance_id int, section_id int,session_date date)",
      "attendance_marks(attendance_id int, student_id int,attendance_status varchar(20))",
      "published_grades(section_id int,student_id int,grade varchar(3))",
    ]) await db.query("CREATE TEMPORARY TABLE " + table);
    await db.query("INSERT INTO academic_terms VALUES (3,'Now','Current','2026-09-01','2026-12-31'),(1,'First','Completed',NULL,NULL),(2,'Second','Completed',NULL,NULL)");
    await db.query("INSERT INTO courses VALUES ('X','One',3),('Y','Two',1),('Z','Three',0)");
    await db.query("INSERT INTO sections VALUES (1,'X',1,1,'First',5),(2,'Y',1,1,'Second',5),(3,'X',2,1,'Now',4),(4,'Y',1,1,'Now',NULL),(5,'X',2,1,'Second',4),(6,'Z',1,1,'Second',4)");
    await db.query("INSERT INTO enrollments(student_id,section_id) VALUES (1,1),(1,2),(1,3),(1,4),(1,5),(1,6),(2,3)");
    const attendance = (id=1) => summary(db,id,"attendance");
    const results = () => summary(db,1,"result");
    assert.deepEqual(await results(), []);
    const empty = await attendance();
    assert.deepEqual(empty.map(r => r.id), [3,4]);
    assert.deepEqual(empty.map(r => r.remaining), [4,null]);
    assert.equal(empty[0].percentage, null);
    await db.query("INSERT INTO attendance_sessions(attendance_id,section_id) VALUES (1,1),(2,3),(3,3)");
    await db.query("INSERT INTO attendance_marks VALUES (1,1,'Absent'),(2,1,'Late'),(2,2,'Absent')");
    const [row] = await attendance();
    assert.deepEqual([row.percentage,row.unmarked,row.remaining,row.absent], [100,1,2,0]);
    assert.deepEqual((await attendance(2)).map(r=>r.percentage), [0]);
    await db.query("INSERT INTO attendance_marks VALUES (3,1,'Absent')");
    assert.equal((await attendance())[0].percentage, 50);
    await db.query("INSERT INTO published_grades VALUES (1,1,'F'),(2,1,'B'),(6,1,'A')");
    assert.equal((await results()).length, 1);
    await db.query("INSERT INTO published_grades VALUES (5,1,'A')");
    const [first, second] = await results();
    assert.equal(first.cgpa, 0);
    assert.equal(first.gpa, first.cgpa);
    assert.equal(second.gpa, 15/4);
    assert.equal(second.cgpa, 15/7);
    assert.equal(second.cumulativeEarned, 4);
    await db.query("INSERT INTO sections VALUES (7,'Y',2,1,NULL,NULL)");
    await db.query("INSERT INTO enrollments(student_id,section_id) VALUES (2,7)");
    await db.query("INSERT INTO attendance_sessions VALUES (4,7,'2026-05-01'),(5,7,'2026-10-01')");
    await db.query("INSERT INTO attendance_marks VALUES (4,2,'Absent'),(5,2,'Present')");
    assert.equal((await attendance(2))[1].percentage, 100);
  } finally {
    db.destroy();
    await pool.end();
  }
});
