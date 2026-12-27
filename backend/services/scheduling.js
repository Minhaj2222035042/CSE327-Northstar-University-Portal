const { requireCondition, text } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { sectionForUpdate, academicState, activeRoster } = require("../repositories/sections");
const { portalSchema } = require("../portalSchema");
const { audit } = require("../activity");
const { randomUUID } = require("node:crypto");
const rooms = require("../classrooms");
const store = require("../repositories/scheduling");

// Serialize booking writers even when no section exists yet.
async function lockBookings(connection) {
  await store.lockBookingWriters(connection);
}

async function saveSection(connection, command) {
  authorize(command.user, "Admin");
  const body = command.body || {};
  const code = text(body.code, 20, "course code").toUpperCase();
  const title = text(body.title, 180, "course title");
  const number = text(body.section, 10, "section number");
  const schedule = text(body.schedule ?? "", 150, "schedule", true) || null;
  const room = text(body.room ?? "", 50, "room", true) || null;
  const semester = text(body.semester ?? "", 40, "semester", true) || null;
  const { enrollmentDrops, sectionTerms } = await portalSchema(connection);
  requireCondition(sectionTerms || !semester, "Saving a section term requires the official Northstar database setup. Contact the portal administrator.", 409);
  const capacity = ["number", "string"].includes(typeof body.capacity) ? Number(body.capacity) : NaN;
  requireCondition(Number.isInteger(capacity) && capacity > 0 && capacity <= 2147483647, "Capacity must be a positive integer.");
  await lockBookings(connection);
  const old = body.id ? await sectionForUpdate(connection, text(body.id, 40, "section ID")) : null;
  if (old) {
    const roster = await activeRoster(connection, old.section_id, enrollmentDrops);
    requireCondition(capacity >= roster.length, "Capacity cannot be below current enrollment.", 409);
    if (old.course_code !== code || old.section_number !== number) {
      const [any] = await store.sectionEnrollment(connection, [old.section_id]);
      const state = await academicState(connection, old.section_id);
      requireCondition(!any && !state.attendance && !state.draft && !state.published,
        "Cannot change course identity with existing enrollments or academic records.", 409);
    }
  }
  const [existingCourse] = await store.lockCourse(connection, [code]);
  await store.createCourse(connection, [code, title]);
  const [course] = await store.courseTitle(connection, [code]);
  requireCondition(course.course_title === title, "Use the existing catalog title for this course code.", 409);
  if (!existingCourse) await audit(connection,command.user,{action:"Course created",type:"Course",id:code,newValue:{title}});
  const id = old?.section_id || randomUUID();
  const values = [code, number, capacity, body.schedule === undefined && old ? old.schedule_text : schedule,
    body.room === undefined && old ? old.room : room];
  if (sectionTerms) values.push(body.semester === undefined && old ? old.semester : semester);
  if (!old || old.is_active) await rooms.checkBooking(connection, {
    section_id: id, schedule_text: values[3], room: values[4], semester: values[5],
  });
  if (old && old.room !== values[4]) await audit(connection, command.user, {
    action: "Classroom changed", type: "Section", id, sectionId: id,
    previousValue: old.room, newValue: values[4],
  });
  if (old) {
    await store.updateSection(connection, [...values, id], sectionTerms);
  } else {
    await store.insertSection(connection, [id, ...values], sectionTerms);
  }
  await audit(connection, command.user, {
    action: old ? "Section updated" : "Section created", type: "Section", id, sectionId: id,
    previousValue: old, newValue: { code, title, section: number, capacity, schedule, room, semester },
  });
  return { sectionId: id };
}

async function changeSection(connection, command) {
  authorize(command.user, "Admin");
  await lockBookings(connection);
  const section = await sectionForUpdate(connection, text(command.params.sectionId, 40, "section ID"));
  const id = section.section_id;
  const { active, facultyId } = command.body || {};
  requireCondition((active === undefined) !== (facultyId === undefined), "Choose one section change.");
  let change;
  if (active !== undefined) {
    requireCondition(typeof active === "boolean", "Enter a valid section status.");
    if (active) await rooms.checkBooking(connection, section);
    await store.setActive(connection, [active, id]);
    change = { action: active ? "Section restored" : "Section archived", previousValue: Boolean(section.is_active), newValue: active };
  } else {
    requireCondition(section.is_active, "Restore this section before assigning faculty.", 409);
    let assignedId = null;
    if (facultyId !== null) {
      const [faculty] = await store.findFaculty(connection, [text(facultyId, 20, "faculty ID")]);
      requireCondition(faculty, "Faculty not found.", 404);
      assignedId = faculty.faculty_id;
    }
    await store.assignFaculty(connection, [assignedId, id]);
    change = { action: "Faculty assignment changed", previousValue: section.faculty_id, newValue: assignedId };
  }
  await audit(connection, command.user, { ...change, type: "Section", id, sectionId: id });
}

module.exports = { saveSection, changeSection };
