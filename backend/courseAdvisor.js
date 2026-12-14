const { conflictingSection, missingPrerequisites, scheduledMeetings } = require("./enrollmentRules");
const { gradePoints } = require("./academicSummary");

const normalizeTerm = value => value?.trim().toLowerCase();
const courseOrder = (first, second) => first.code.localeCompare(second.code, "en");
const knownSchedule = schedule => {
  const meetings = scheduledMeetings(schedule);
  return meetings.length > 0 && meetings.every(row => row.end > row.start);
};
const sortSections = (first, second) => second.availableSeats - first.availableSeats || first.id.localeCompare(second.id, "en");

function advise(data, { semester, creditBudget } = {}) {
  const courses = data.courses.filter(course => course.active);
  const offered = data.sections.filter(section => section.active && section.courseActive);
  const termsByKey = new Map(offered.filter(section => section.semester?.trim())
    .map(section => [normalizeTerm(section.semester), section.semester.trim()]));
  const terms = [...termsByKey.values()].sort();
  const selectedTerm = semester ? termsByKey.get(normalizeTerm(semester)) : terms.length === 1 ? terms[0] : null;
  const selectedKey = normalizeTerm(selectedTerm);
  const activeIds = new Set(data.enrollments.map(row => row.sectionId));
  const registered = data.sections.filter(section => activeIds.has(section.id));
  const registeredCodes = new Set(registered.map(section => section.code));
  const schedule = registered.filter(section => section.active &&
    (!selectedKey || !normalizeTerm(section.semester) || normalizeTerm(section.semester) === selectedKey))
    .map(section => ({ ...section, schedule_text: section.schedule }));
  const published = data.published.filter(row => Object.hasOwn(gradePoints, row.grade));
  const passed = new Set(published.filter(row => row.grade !== "F").map(row => row.code.toUpperCase()));
  const failed = new Set(published.filter(row => row.grade === "F").map(row => row.code.toUpperCase()));
  const offeredByCode = Map.groupBy(offered, section => section.code);
  const rulesByCode = Map.groupBy(data.advisorRules, rule => rule.code);
  const faculty = new Map(data.faculty.map(person => [person.id, person.name]));
  const activeCodes = new Set(courses.map(course => course.code));
  const unlocks = Map.groupBy(data.advisorRules.filter(rule => activeCodes.has(rule.code)), rule => rule.prerequisite);

  const results = courses.map(course => {
    const reasons = [];
    const rejectionReasons = [];
    const conditions = [];
    const prerequisites = (rulesByCode.get(course.code) || []).map(rule => ({
      code: rule.prerequisite, met: passed.has(rule.prerequisite.toUpperCase()), description: rule.reason,
    }));
    const missing = missingPrerequisites(prerequisites.map(rule => rule.code), passed);
    const code = course.code.toUpperCase();
    if (passed.has(code)) rejectionReasons.push("A published passing grade already exists for this course.");
    if (registeredCodes.has(course.code)) rejectionReasons.push("You already have an enrollment in this course.");
    if (missing.length) rejectionReasons.push(`Missing prerequisites: ${missing.join(", ")}.`);
    if (!prerequisites.length) conditions.push("Prerequisite information is unavailable.");
    else if (!missing.length) reasons.push("All configured prerequisites have published passing grades.");
    if (failed.has(code) && !passed.has(code)) conditions.push("A previous attempt has a published F. Confirm retake eligibility with the university.");
    if (!Number.isFinite(course.credits) || course.credits <= 0) conditions.push("Course credit information is unavailable.");
    else if (creditBudget != null && course.credits > creditBudget) rejectionReasons.push("This course exceeds your planning credit budget.");
    else if (creditBudget != null) reasons.push("This course fits within your planning credit budget.");
    if (!selectedTerm) conditions.push("Select an available semester to confirm term and schedule compatibility.");

    const candidates = (offeredByCode.get(course.code) || []).filter(section =>
      !selectedKey || !normalizeTerm(section.semester) || normalizeTerm(section.semester) === selectedKey);
    const sections = candidates.map(section => {
      const availableSeats = Math.max(0, section.capacity - section.enrolled);
      const conflict = conflictingSection({ ...section, schedule_text: section.schedule }, schedule);
      const rejected = [
        ...(!availableSeats ? ["Section is full."] : []),
        ...(section.academicLocked ? ["Registration is closed for this section."] : []),
        ...(conflict ? [`Schedule conflicts with ${conflict.code}.`] : []),
      ];
      const pending = [
        ...(!section.semester?.trim() ? ["Section semester is unavailable."] : []),
        ...(!knownSchedule(section.schedule) || schedule.some(row => !knownSchedule(row.schedule))
          ? ["Schedule information is incomplete."] : []),
      ];
      return { id: section.id, section: section.section, semester: section.semester, schedule: section.schedule,
        room: section.room, faculty: faculty.get(section.facultyId) ?? null, availableSeats,
        status: rejected.length ? "ineligible" : pending.length ? "conditional" : "eligible",
        reasons: [...rejected, ...pending] };
    }).sort(sortSections);
    const availableSections = sections.filter(section => section.status !== "ineligible");
    const eligibleSections = availableSections.filter(section => section.status === "eligible");
    if (!availableSections.length) rejectionReasons.push(candidates.length
      ? "Every listed section is full, closed or conflicts with your schedule." : "No active sections are offered for this selection.");
    else if (!eligibleSections.length) conditions.push("Confirm a section's schedule and semester.");
    else if (selectedTerm) reasons.push("At least one section has room and no detected conflict with your schedule.");
    const unlocksCourses = [...new Set((unlocks.get(course.code) || []).map(rule => rule.code))].sort();
    if (unlocksCourses.length) reasons.push(`A passing grade satisfies a listed prerequisite for ${unlocksCourses.join(", ")}.`);
    return {
      id: course.id, code: course.code, title: course.title, credits: course.credits, prerequisites,
      status: rejectionReasons.length ? "ineligible" : conditions.length ? "conditional" : "eligible",
      reasons: [...reasons, ...conditions], rejectionReasons, sections, availableSections, unlocksCourses,
    };
  });

  const order = { eligible: 0, conditional: 1, ineligible: 2 };
  const bestSeats = course => course.availableSections.find(section => section.status === "eligible")?.availableSeats || 0;
  results.sort((first, second) => order[first.status] - order[second.status] ||
    second.unlocksCourses.length - first.unlocksCourses.length || bestSeats(second) - bestSeats(first) || courseOrder(first, second));
  const suggestedSections = [];
  let totalRecommendedCredits = 0;
  let rank = 0;
  for (const course of results) {
    if (course.status !== "eligible") continue;
    course.rank = ++rank;
    if (creditBudget != null && totalRecommendedCredits + course.credits > creditBudget) continue;
    const section = course.availableSections.find(row => row.status === "eligible" &&
      !conflictingSection({ ...row, schedule_text: row.schedule }, suggestedSections));
    if (!section) continue;
    suggestedSections.push({ sectionId: section.id, code: course.code, schedule_text: section.schedule, semester: section.semester });
    totalRecommendedCredits += course.credits;
  }
  return {
    terms, semester: selectedTerm ?? null, recommendations: results, totalRecommendedCredits,
    suggestedSections: suggestedSections.map(({ sectionId, code }) => ({ sectionId, code })),
    constraints: { creditBudget: creditBudget ?? null, publishedHistoryAvailable: published.length > 0 },
  };
}

module.exports = { advise };
