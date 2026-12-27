const { query } = require("./query");

function lockStudent(connection, values) {
  return query(connection, "SELECT student_id FROM students WHERE student_id = ? FOR UPDATE", values);
}

function prerequisites(connection, values) {
  return query(connection, "SELECT prerequisite_code FROM advisor_rules WHERE course_code = ? ORDER BY prerequisite_code", values);
}

function completedCourses(connection, values) {
  return query(connection, `
        SELECT DISTINCT s.course_code FROM published_grades g JOIN sections s USING (section_id)
        WHERE g.student_id = ? AND g.grade NOT IN ('', 'F')`, values);
}

function scheduledSections(connection, values, schema) {
  return query(connection, `
    SELECT s.section_id, s.course_code, s.schedule_text, ${schema.sectionTerms ? "s.semester" : "NULL AS semester"}
    FROM enrollments e JOIN sections s USING (section_id)
    WHERE e.student_id = ? AND s.is_active = 1${schema.enrollmentDrops ? " AND e.dropped_at IS NULL" : ""}
    ORDER BY s.section_id`, values);
}

function findEnrollment(connection, values, enrollmentDrops) {
  const dropDate = enrollmentDrops ? "dropped_at" : "NULL AS dropped_at";
  return query(connection, `SELECT ${dropDate} FROM enrollments WHERE student_id = ? AND section_id = ?`, values);
}

function dropEnrollment(connection, values) {
  return query(connection, "UPDATE enrollments SET dropped_at = UTC_TIMESTAMP() WHERE student_id = ? AND section_id = ?", values);
}

function availableCourse(connection, values) {
  return query(connection, "SELECT is_active FROM courses WHERE course_code = ? LOCK IN SHARE MODE", values);
}

function duplicateCourse(connection, values, enrollmentDrops) {
  const active = enrollmentDrops ? " AND e.dropped_at IS NULL" : "";
  return query(connection, `
      SELECT 1 FROM enrollments e JOIN sections s USING (section_id)
      WHERE e.student_id = ? AND s.course_code = ?${active} LIMIT 1`, values);
}

function restoreEnrollment(connection, values) {
  return query(connection, "UPDATE enrollments SET dropped_at = NULL WHERE student_id = ? AND section_id = ?", values);
}

function insertEnrollment(connection, values) {
  return query(connection, "INSERT INTO enrollments (student_id, section_id) VALUES (?, ?)", values);
}

module.exports = { lockStudent, prerequisites, completedCourses, scheduledSections, findEnrollment, dropEnrollment, availableCourse, duplicateCourse, restoreEnrollment, insertEnrollment };
