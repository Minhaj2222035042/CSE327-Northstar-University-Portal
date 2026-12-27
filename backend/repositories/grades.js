const { query } = require("./query");

function lockedGrades(connection, values) {
  return query(connection, "SELECT student_id, grade, reopen_reason FROM published_grades WHERE section_id=? FOR UPDATE", values);
}

function drafts(connection, values) {
  return query(connection, "SELECT student_id,grade,assessment FROM draft_grades WHERE section_id=?", values);
}

function publishGrade(connection, values) {
  return query(connection, `INSERT INTO published_grades (section_id,student_id,grade,semester,published_at)
        VALUES (?,?,?,?,UTC_TIMESTAMP())`, values);
}

function saveAssessment(connection, values) {
  return query(connection, `INSERT INTO draft_grades (section_id,student_id,grade,assessment,submitted_at)
    VALUES (?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL)) ON DUPLICATE KEY UPDATE
    grade=VALUES(grade),assessment=VALUES(assessment),submitted_at=VALUES(submitted_at)`, values);
}

function correctGrade(connection, values) {
  return query(connection, `UPDATE published_grades SET grade=?,published_at=UTC_TIMESTAMP(),
    reopen_reason=NULL,reopened_by=NULL WHERE section_id=? AND student_id=? AND reopen_reason IS NOT NULL`, values);
}

module.exports = { lockedGrades, drafts, publishGrade, saveAssessment, correctGrade };
