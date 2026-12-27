const { requireCondition, text } = require("../validators/input");
const { audit } = require("../activity");
const { facultyRoster, submission, allowedMarks } = require("./roster");
const store = require("../repositories/attendance");

async function updatePlan(connection, command) {
  const { section, id } = await facultyRoster(connection, command);
  const count = command.body.planned;
  const [row] = await store.countSessions(connection, [id]);
  requireCondition(count === null || (Number.isInteger(count) && count >= Number(row.sessions) && count <= 65535),
    "Enter a whole number at least as large as the recorded session count.");
  await store.updatePlan(connection, [count, id]);
  await audit(connection, command.user, { action: "Class plan updated", type: "Section", id, sectionId: id,
    previousValue: section.planned_classes, newValue: count, note: "Planned classes" });
}

async function recordAttendance(connection, command) {
  const { id, facultyId, students, term } = await facultyRoster(connection, command);
  const date = text(command.body.date, 10, "session date");
  const parsed = new Date(`${date}T00:00:00Z`);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(new Date());
  requireCondition(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(+parsed) &&
    parsed.toISOString().slice(0, 10) === date && date <= today, "Choose a valid session date.");
  requireCondition(!term || (date >= term.startDate && date <= term.endDate), "Choose a date within the current semester.");
  const entries = submission(command.body.marks, students, allowedMarks, true);
  await store.saveSession(connection, [id, date]);
  const [{ attendance_id: session }] = await store.findSession(connection, [id, date]);
  const before = await store.attendanceBefore(connection, [session]);
  const previous = new Map(before.map(row => [row.student_id,row.attendance_status]));
  if (entries.every(([student,mark])=>previous.get(student)===mark)) return;
  for (const [student, mark] of entries) {
    await store.saveMark(connection, [session, student, mark]);
  }
  await audit(connection, command.user, {
    action: before.length ? "Attendance updated" : "Attendance submitted", type: "Section", id, sectionId: id,
    previousValue: Object.fromEntries(before.map(row => [row.student_id, row.attendance_status])),
    newValue: command.body.marks, semester: term?.semester, note: `Faculty context: ${facultyId}. Date: ${date}`,
  });
}

module.exports = { updatePlan, recordAttendance };
