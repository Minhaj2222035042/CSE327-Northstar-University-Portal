const { portalSchema } = require("../portalSchema");

async function summaryRows(db, id, kind, semester) {
  const { enrollmentDrops } = await portalSchema(db);
  const enrolled = `FROM enrollments e JOIN sections s ON s.section_id=e.section_id
    JOIN courses c ON c.course_code=s.course_code
    ${kind === "result" ? "LEFT JOIN published_grades p ON p.section_id=e.section_id AND p.student_id=e.student_id" : ""}
    JOIN academic_terms t ON (CONVERT(${kind === "result" ? "COALESCE(s.semester,p.semester)" : "s.semester"} USING utf8mb4) COLLATE utf8mb4_unicode_ci=t.semester
      ${kind === "attendance" ? "OR s.semester IS NULL" : ""})
    AND e.student_id=? ${enrollmentDrops ? "AND e.dropped_at IS NULL" : ""}`;
  if (kind === "result") {
    const [rows] = await db.execute(`SELECT t.semester,c.credits,p.grade ${enrolled}
      WHERE t.term_status='Completed' ORDER BY t.term_order`, [id]);
    return rows;
  }
  const [rows] = await db.execute(`SELECT t.semester,s.section_id AS id,s.course_code AS code,
    s.section_number AS section,c.course_title AS title,f.full_name AS faculty,
    s.planned_classes AS planned, COUNT(a.attendance_id) AS completed,
    COUNT(CASE WHEN m.attendance_status IN ('Present','Late') THEN 1 END) AS present,
    COUNT(CASE WHEN m.attendance_status='Absent' THEN 1 END) AS absent
    ${enrolled}
    LEFT JOIN faculty f ON f.faculty_id=s.faculty_id
    LEFT JOIN attendance_sessions a ON a.section_id=s.section_id
      AND (s.semester IS NOT NULL OR a.session_date BETWEEN t.start_date AND t.end_date)
    LEFT JOIN attendance_marks m ON m.attendance_id=a.attendance_id AND m.student_id=e.student_id
    WHERE ${semester === undefined ? "t.term_status='Current'" : "t.semester=?"} AND (s.semester IS NOT NULL OR a.attendance_id IS NOT NULL)
    GROUP BY t.semester,s.section_id,s.course_code,s.section_number,c.course_title,f.full_name,s.planned_classes
    ${semester === undefined ? "" : "HAVING COUNT(m.attendance_status) > 0"}
    ORDER BY s.course_code,s.section_number`, semester === undefined ? [id] : [id, semester]);
  return rows;
}

async function advisorRows(db, id) {
  const schema = await portalSchema(db);
  const [rows] = await db.execute(`
    SELECT c.course_code AS code, c.credits, p.grade, p.semester,
      EXISTS(SELECT 1 FROM study_materials m WHERE m.section_id=s.section_id) AS hasSlides,
      COUNT(am.mark_id) AS sessions, COUNT(IF(am.attendance_status IN ('Present','Late'),1,NULL)) AS attended
    FROM students st JOIN enrollments e ON e.student_id=st.student_id
    JOIN sections s ON s.section_id=e.section_id JOIN courses c ON c.course_code=s.course_code
    LEFT JOIN published_grades p ON p.section_id=s.section_id AND p.student_id=st.student_id
    LEFT JOIN attendance_sessions a ON a.section_id=s.section_id
    LEFT JOIN attendance_marks am ON am.attendance_id=a.attendance_id AND am.student_id=st.student_id
    WHERE st.student_id=? ${schema.enrollmentDrops ? "AND e.dropped_at IS NULL" : ""}
    GROUP BY s.section_id,c.course_code,c.credits,p.grade,p.semester`, [id]);
  return rows;
}

module.exports = { summaryRows, advisorRows };
