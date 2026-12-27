const { query } = require("./query");

function listSections(connection, schema) {
  const count = schema.enrollmentDrops
    ? "(SELECT COUNT(*) FROM enrollments e WHERE e.section_id = v.section_id AND e.dropped_at IS NULL)"
    : "v.enrolled_count";
  return query(connection, `
    SELECT v.section_id, v.course_code, v.course_title, v.section_number, v.capacity,
           ${count} AS enrolled_count,
           v.faculty_name, v.schedule_text, v.room, v.is_active, c.credits
    FROM v_section_enrollment v JOIN courses c USING (course_code) WHERE v.is_active = 1${schema.courseAvailability ? " AND c.is_active = 1" : ""}`);
}

module.exports = { listSections };
