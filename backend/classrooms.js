const fs = require("node:fs");
const path = require("node:path");
const { scheduledMeetings, conflictingSection, completeSchedule } = require("./enrollmentRules");

const file = process.env.NODE_ENV === "test" && process.env.TEST_CLASSROOM_FILE
  ? process.env.TEST_CLASSROOM_FILE : path.join(__dirname, "config", "classrooms.json");
const key = room => (room || "").normalize("NFKC").toUpperCase().replace(/[\s-]+/g, "");
const directory = () => JSON.parse(fs.readFileSync(file, "utf8"));

function save(room, body) {
  const entry = {};
  for (const field of ["building", "floor", "description", "start", "landmarks", "elevator", "stairs", "accessibility", "walkingTime", "steps"]) {
    const value = body[field] ?? "";
    if (typeof value !== "string" || value.length > (field === "steps" ? 4000 : 300))
      throw Object.assign(new Error("Invalid " + field), { status: 400 });
    entry[field] = value.trim();
  }
  entry.steps = entry.steps.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!key(room) || body.verified !== true || (entry.steps.length && !entry.start) || (entry.walkingTime && !entry.steps.length))
    throw Object.assign(new Error("Confirm verified information and provide a starting point for directions and a route for walking time."), { status: 400 });
  const records = { ...directory(), [key(room)]: entry };
  fs.writeFileSync(file + ".tmp", JSON.stringify(records, null, 2) + "\n");
  fs.renameSync(file + ".tmp", file);
}

async function checkBooking(connection, candidate) {
  if (!candidate.room) return;
  const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
  if (!key(candidate.room) || /[\x00-\x1f]/.test(candidate.room)) fail("Enter a valid classroom.");
  const [rows] = await connection.query("SELECT * FROM sections WHERE is_active = 1 FOR UPDATE");
  const others = rows.filter(row => row.section_id !== candidate.section_id && key(row.room) === key(candidate.room) &&
    (!row.semester || !candidate.semester || row.semester.toLowerCase() === candidate.semester.toLowerCase()));
  if (candidate.schedule_text && !scheduledMeetings(candidate.schedule_text).length)
    fail("Enter a schedule such as Mon 09:00-10:30 or leave it blank.");
  if (!others.length) return;
  if ([candidate, ...others].some(row => !completeSchedule(row.schedule_text)))
    fail("Shared rooms require complete meeting days and time ranges for every booking.", 409);
  if (conflictingSection(candidate, others)) fail("This classroom is already booked at that time.", 409);
}

module.exports = { key, directory, save, checkBooking };
