const { requireCondition, text } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { sectionForUpdate, activeRoster } = require("../repositories/sections");
const { portalSchema, currentTerm } = require("../portalSchema");

const allowedMarks = new Set(["Present", "Late", "Absent"]);

async function facultyRoster(connection, command) {
  const facultyId = text(command.body?.facultyId ?? command.user.id, 20, "faculty ID");
  authorize(command.user, "Faculty", facultyId);
  const section = await sectionForUpdate(connection, text(command.params.sectionId, 40, "section ID"));
  requireCondition(section.is_active && section.faculty_id === facultyId, "Section is not assigned to this faculty.", 403);
  const id = section.section_id;
  const schema = await portalSchema(connection);
  const term = await currentTerm(connection, schema);
  requireCondition(term && (!section.semester || section.semester === term.semester),
    "Only current semester sections can be edited.", 403);
  const roster = await activeRoster(connection, id, schema.enrollmentDrops);
  requireCondition(roster.length, "No enrolled students.", 409);
  return { section, id, facultyId, term, schema, students: roster.map(row => row.student_id) };
}

function submission(value, students, options, complete) {
  requireCondition(value && typeof value === "object" && !Array.isArray(value), "Enter a valid roster submission.");
  const entries = Object.entries(value);
  const roster = new Set(students);
  requireCondition(entries.every(([id, item]) => roster.has(id) && options.has(item)), "Submission includes an invalid student or value.");
  requireCondition(!complete || entries.length === students.length, "Complete every enrolled student's record.");
  return entries;
}

module.exports = { facultyRoster, submission, allowedMarks };
