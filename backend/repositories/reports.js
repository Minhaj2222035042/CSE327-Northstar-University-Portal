const {query} = require("./query");

function findStudent(db,id) {
  return query(db,"SELECT student_id AS id FROM students WHERE student_id=?", [id]);
}

async function dashboardCounts(db,schema) {
  const [counts] = await query(db,`SELECT
    (SELECT COUNT(*) FROM students) students,(SELECT COUNT(*) FROM faculty) faculty,
    (SELECT COUNT(*) FROM courses) courses,(SELECT COUNT(*) FROM sections WHERE is_active=1) sections,
    (SELECT COUNT(*) FROM enrollments e JOIN sections s USING(section_id)
      WHERE s.is_active=1 ${schema.enrollmentDrops?"AND e.dropped_at IS NULL":""}) enrollments,
    (SELECT COUNT(*) FROM student_payments WHERE payment_status='Pending') pending,
    (SELECT COUNT(*) FROM published_grades) results`);
  return counts;
}

function profiles(db, role, id) {
  const [directory,key] = role==="Faculty" ? ["faculty","faculty_id"] : ["students","student_id"];
  const list = `SELECT p.${key} id,p.full_name name,p.department,p.email,p.phone,u.is_active accountActive
    FROM ${directory} p LEFT JOIN portal_users u ON CONVERT(u.user_id USING utf8mb4) COLLATE utf8mb4_unicode_ci=CONVERT(p.${key} USING utf8mb4) COLLATE utf8mb4_unicode_ci AND u.role=?`;
  return id === undefined ? query(db,list+" ORDER BY p.full_name",[role]) : query(db,list+" WHERE p."+key+"=?",[role,id]);
}

function facultyMaterials(db,id) {
  return query(db,`SELECT m.material_id id,m.title,m.file_type mime,m.original_file_name filename,
        s.course_code code,s.section_number section,s.semester FROM study_materials m JOIN sections s USING(section_id)
        WHERE m.faculty_id=? ORDER BY m.uploaded_at DESC`,[id]);
}

async function sectionRecords(db,id,schema) {
  const roster=await query(db,`SELECT e.student_id id, st.full_name name,g.grade,g.reopen_reason reason,d.assessment
    FROM enrollments e JOIN students st USING(student_id)
    LEFT JOIN published_grades g USING(section_id,student_id)
    LEFT JOIN draft_grades d USING(section_id,student_id)
    WHERE e.section_id=? ${schema.enrollmentDrops?"AND e.dropped_at IS NULL":""} ORDER BY e.student_id`,[id]);
  const attendance=await query(db,`SELECT a.session_date day,m.student_id id,m.attendance_status mark
    FROM attendance_sessions a JOIN attendance_marks m USING(attendance_id)
    WHERE a.section_id=? ORDER BY a.session_date DESC`,[id]);
  return {roster,attendance};
}

module.exports = {findStudent, dashboardCounts, profiles, facultyMaterials, sectionRecords};
