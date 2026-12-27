const { requireCondition, text } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { sectionForUpdate, academicState, activeRoster } = require("../repositories/sections");
const { portalSchema } = require("../portalSchema");
const { conflictingSection, missingPrerequisites } = require("../enrollmentRules");
const { audit } = require("../activity");
const store = require("../repositories/enrollment");

async function register(connection, command) {
  const studentId = text(command.body?.studentId ?? command.user.id, 20, "student ID");
  authorize(command.user, "Admin");
  const { sectionIds } = command.body || {};
  requireCondition(Array.isArray(sectionIds) && sectionIds.length > 0 && sectionIds.length <= 30,
    "Select between 1 and 30 sections.");
  const ids = [...new Set(sectionIds.map(id => text(id, 40, "section ID")))].sort();
  const schema = await portalSchema(connection);
  const canonicalId = await lockStudent(connection, studentId);
  for (const id of ids) await changeEnrollment(connection, command.user, canonicalId, id, false, schema);
  return { message: "Registration saved successfully.", registeredSections: ids };
}

async function drop(connection, command) {
  const studentId = text(command.body?.studentId ?? command.user.id, 20, "student ID");
  authorize(command.user, "Admin");
  const schema = await portalSchema(connection);
  requireCondition(schema.enrollmentDrops, "Course drops require the official Northstar database setup. Contact the portal administrator.", 409);
  const canonicalId = await lockStudent(connection, studentId);
  await changeEnrollment(connection, command.user, canonicalId, text(command.params.sectionId, 40, "section ID"), true, schema);
}

async function lockStudent(connection, id) {
  const [student] = await store.lockStudent(connection, [id]);
  requireCondition(student, "Student not found.", 404);
  return student.student_id;
}

async function validateEnrollmentRules(connection, studentId, section, schema) {
  if (schema.advisorRules) {
    const rules = await store.prerequisites(connection, [section.course_code]);
    if (rules.length) {
      const completed = await store.completedCourses(connection, [studentId]);
      const passed = new Set(completed.map(course => course.course_code.toUpperCase()));
      const missing = missingPrerequisites(rules.map(rule => rule.prerequisite_code), passed);
      requireCondition(!missing.length, `Missing prerequisite: ${missing.join(", ")}.`, 409);
    }
  }

  const enrolled = await store.scheduledSections(connection, [studentId], schema);
  const conflict = conflictingSection(section, enrolled);
  requireCondition(!conflict, `Schedule conflicts with ${conflict?.course_code}.`, 409);
}

async function changeEnrollment(connection, user, studentId, id, dropping, schema) {
  const { enrollmentDrops, courseAvailability } = schema;
  const section = await sectionForUpdate(connection, id);
  id = section.section_id;
  const state = await academicState(connection, id);
  requireCondition(!state.attendance && !state.draft && !state.published,
    dropping ? "Course drop requires academic review." : "Registration is closed for this section.", 409);
  const [prior] = await store.findEnrollment(connection, [studentId, id], enrollmentDrops);
  if (dropping) {
    requireCondition(prior && !prior.dropped_at, "Enrollment not found.", 404);
    await store.dropEnrollment(connection, [studentId, id]);
  } else {
    requireCondition(section.is_active, "Section is unavailable.", 409);
    if (courseAvailability) {
      const [course] = await store.availableCourse(connection, [section.course_code]);
      requireCondition(course?.is_active, "This course is unavailable for registration.", 409);
    }
    requireCondition(!prior || prior.dropped_at, "Student is already enrolled.", 409);
    const [duplicate] = await store.duplicateCourse(connection, [studentId, section.course_code], enrollmentDrops);
    requireCondition(!duplicate, "Student is already enrolled in this course.", 409);
    const roster = await activeRoster(connection, id, enrollmentDrops);
    requireCondition(roster.length < section.capacity, "Section is full.", 409);
    await validateEnrollmentRules(connection, studentId, section, schema);
    if (prior) {
      await store.restoreEnrollment(connection, [studentId, id]);
    } else {
      await store.insertEnrollment(connection, [studentId, id]);
    }
  }
  const enrollment = { studentId, sectionId: id };
  await audit(connection, user, {
    action: dropping ? "Course dropped" : "Course registered", type: "Enrollment", id: `${id}:${studentId}`,
    sectionId: id, previousValue: dropping ? enrollment : null, newValue: dropping ? null : enrollment,
  });
}

module.exports = { register, drop };
