const { query } = require("./query");

function lockMark(connection, values) {
  return query(connection, `SELECT m.mark_id,m.attendance_status FROM attendance_marks m
      JOIN attendance_sessions a USING(attendance_id) WHERE a.section_id=? AND m.student_id=?
      AND a.session_date=? FOR UPDATE`, values);
}

function correctMark(connection, values) {
  return query(connection, "UPDATE attendance_marks SET attendance_status=? WHERE mark_id=?", values);
}

function lockGrade(connection, values) {
  return query(connection, `SELECT grade,semester,reopen_reason FROM published_grades
    WHERE section_id=? AND student_id=? FOR UPDATE`, values);
}

function lockDraft(connection, values) {
  return query(connection, "SELECT assessment FROM draft_grades WHERE section_id=? AND student_id=? FOR UPDATE", values);
}

function updateLetter(connection, values) {
  return query(connection, "UPDATE published_grades SET grade=?,published_at=UTC_TIMESTAMP() WHERE section_id=? AND student_id=?", values);
}

function setGradeLock(connection, values) {
  return query(connection, "UPDATE published_grades SET reopen_reason=?,reopened_by=? WHERE section_id=? AND student_id=?", values);
}

module.exports = { lockMark, correctMark, lockGrade, lockDraft, updateLetter, setGradeLock };
