const { query } = require("./query");

function lockCatalogCourse(connection, values) {
  return query(connection, "SELECT * FROM courses WHERE course_code = ? FOR UPDATE", values);
}

function saveCourse(connection, values, mode) {
  const upsert = mode === "create" ? "" :
    " ON DUPLICATE KEY UPDATE course_title = VALUES(course_title), credits = VALUES(credits)";
  return query(connection, `INSERT INTO courses (course_code, course_title, credits) VALUES (?, ?, ?)${upsert}`, values);
}

function lockAvailability(connection, values) {
  return query(connection, "SELECT is_active FROM courses WHERE course_code = ? FOR UPDATE", values);
}

function setAvailability(connection, values) {
  return query(connection, "UPDATE courses SET is_active = ? WHERE course_code = ?", values);
}

module.exports = { lockCatalogCourse, saveCourse, lockAvailability, setAvailability };
