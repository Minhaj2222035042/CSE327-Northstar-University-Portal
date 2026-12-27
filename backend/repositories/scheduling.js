const { query } = require("./query");

function lockBookingWriters(connection) {
  return query(connection, "SELECT user_id FROM portal_users WHERE role = 'Admin' ORDER BY user_id LIMIT 1 FOR UPDATE");
}

function sectionEnrollment(connection, values) {
  return query(connection, "SELECT 1 FROM enrollments WHERE section_id = ? LIMIT 1", values);
}

function lockCourse(connection, values) {
  return query(connection, "SELECT course_code FROM courses WHERE course_code=? FOR UPDATE", values);
}

function createCourse(connection, values) {
  return query(connection, `
    INSERT INTO courses (course_code, course_title) VALUES (?, ?)
    ON DUPLICATE KEY UPDATE course_code = VALUES(course_code)`, values);
}

function courseTitle(connection, values) {
  return query(connection, "SELECT course_title FROM courses WHERE course_code = ?", values);
}

function updateSection(connection, values, sectionTerms) {
  return query(connection, `UPDATE sections SET course_code = ?, section_number = ?, capacity = ?,
      schedule_text = ?, room = ?${sectionTerms ? ", semester = ?" : ""} WHERE section_id = ?`, values);
}

function insertSection(connection, values, sectionTerms) {
  return query(connection, `INSERT INTO sections (section_id, course_code, section_number, capacity,
      schedule_text, room${sectionTerms ? ", semester" : ""}) VALUES (?, ?, ?, ?, ?, ?${sectionTerms ? ", ?" : ""})`, values);
}

function setActive(connection, values) {
  return query(connection, "UPDATE sections SET is_active = ? WHERE section_id = ?", values);
}

function findFaculty(connection, values) {
  return query(connection, "SELECT faculty_id FROM faculty WHERE faculty_id = ?", values);
}

function assignFaculty(connection, values) {
  return query(connection, "UPDATE sections SET faculty_id = ? WHERE section_id = ?", values);
}

module.exports = { lockBookingWriters, sectionEnrollment, lockCourse, createCourse, courseTitle, updateSection, insertSection, setActive, findFaculty, assignFaculty };
