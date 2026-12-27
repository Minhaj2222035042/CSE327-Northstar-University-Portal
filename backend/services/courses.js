const { requireCondition, text, checkEditMode } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { portalSchema } = require("../portalSchema");
const { audit } = require("../activity");
const store = require("../repositories/courses");

async function saveCourse(connection, command) {
  authorize(command.user, "Admin");
  const id = text(command.params.code, 20, "course code").toUpperCase();
  const title = text(command.body?.title, 180, "course title");
  const input = command.body.credits;
  const credits = input === "" || input === null ? null
    : ["number", "string"].includes(typeof input) ? Number(input) : NaN;
  requireCondition(credits === null || (Number.isFinite(credits) && credits >= 0 && credits <= 99.9 &&
    Number.isInteger(credits * 10)), "Credits must be between 0 and 99.9 with at most one decimal place.");
  const [old] = await store.lockCatalogCourse(connection, [id]);
  checkEditMode(command.body.mode, old);
  await store.saveCourse(connection, [id, title, credits], command.body.mode);
  await audit(connection, command.user, { action: old ? "Course updated" : "Course created", type: "Course", id,
    previousValue: old, newValue: { title, credits } });
}

async function changeAvailability(connection, command) {
  authorize(command.user, "Admin");
  const id = text(command.params.code, 20, "course code").toUpperCase();
  const active = command.body?.active;
  requireCondition(typeof active === "boolean", "Specify course availability.");
  const { courseAvailability } = await portalSchema(connection);
  requireCondition(courseAvailability, "Course-wide availability is unavailable on the official schema. Manage individual sections instead.", 409);
  const [old] = await store.lockAvailability(connection, [id]);
  requireCondition(old, "Course not found.", 404);
  if (Boolean(old.is_active) === active) return;
  await store.setAvailability(connection, [active, id]);
  await audit(connection, command.user, { action: active ? "Course made available" : "Course closed to registration",
    type: "Course", id, previousValue: Boolean(old.is_active), newValue: active });
}

module.exports = { saveCourse, changeAvailability };
