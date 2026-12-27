const { query } = require("./query");

function countSessions(connection, values) {
  return query(connection, "SELECT COUNT(*) AS sessions FROM attendance_sessions WHERE section_id=?", values);
}

function updatePlan(connection, values) {
  return query(connection, "UPDATE sections SET planned_classes=? WHERE section_id=?", values);
}

function saveSession(connection, values) {
  return query(connection, `
    INSERT INTO attendance_sessions (section_id, session_date) VALUES (?, ?)
    ON DUPLICATE KEY UPDATE session_date = VALUES(session_date)`, values);
}

function findSession(connection, values) {
  return query(connection, "SELECT attendance_id FROM attendance_sessions WHERE section_id = ? AND session_date = ?", values);
}

function attendanceBefore(connection, values) {
  return query(connection, "SELECT student_id, attendance_status FROM attendance_marks WHERE attendance_id = ?", values);
}

function saveMark(connection, values) {
  return query(connection, `INSERT INTO attendance_marks (attendance_id, student_id, attendance_status) VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE attendance_status = VALUES(attendance_status)`, values);
}

module.exports = { countSessions, updatePlan, saveSession, findSession, attendanceBefore, saveMark };
