const { query } = require("./query");
const { requireCondition } = require("../validators/input");

function lockSection(connection, values) {
  return query(connection, "SELECT * FROM sections WHERE section_id = ? FOR UPDATE", values);
}

function readState(connection, values) {
  return query(connection, `
    SELECT EXISTS(SELECT 1 FROM attendance_sessions WHERE section_id = ?) AS attendance,
           EXISTS(SELECT 1 FROM draft_grades WHERE section_id = ?) AS draft,
           EXISTS(SELECT 1 FROM published_grades WHERE section_id = ?) AS published`, values);
}

function roster(connection, values, active) {
  return query(connection, `SELECT student_id FROM enrollments WHERE section_id = ?${active} ORDER BY student_id`, values);
}

async function sectionForUpdate(connection, id) {
  const [section] = await lockSection(connection, [id]);
  requireCondition(section, "Section not found.", 404);
  return section;
}

async function academicState(connection, id) {
  const [record] = await readState(connection, [id, id, id]);
  return record;
}

async function activeRoster(connection, id, enrollmentDrops) {
  const active = enrollmentDrops ? " AND dropped_at IS NULL" : "";
  return roster(connection, [id], active);
}

module.exports = { sectionForUpdate, academicState, activeRoster };
