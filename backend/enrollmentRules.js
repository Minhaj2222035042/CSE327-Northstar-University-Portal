const { scheduledMeetings, completeSchedule } = require("../shared/schedule.mjs");

function overlaps(first, second) {
  if (first.day !== second.day) return false;
  if (first.start === second.start) return true;
  return first.start < second.start ? second.start < first.end : first.start < second.end;
}

function conflictingSection(candidate, enrolled) {
  const toAdd = scheduledMeetings(candidate.schedule_text);
  if (!toAdd.length) return undefined;
  return enrolled.find(section => {
    if (candidate.semester && section.semester &&
        candidate.semester.trim().toLowerCase() !== section.semester.trim().toLowerCase()) return false;
    const current = scheduledMeetings(section.schedule_text);
    return toAdd.some(meeting => current.some(existing => overlaps(meeting, existing)));
  });
}

function missingPrerequisites(codes, passed) {
  return codes.filter(code => !passed.has(code.toUpperCase()));
}

module.exports = { completeSchedule, conflictingSection, scheduledMeetings, missingPrerequisites };
