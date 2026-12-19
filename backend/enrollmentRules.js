const days = "Sun(?:day)?|Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?";
const dayGroup = `(?:${days})(?:\\s*(?:[/,&+]|and)\\s*(?:${days}))*`;
const clock = "(\\d{1,2})(?::(\\d{2}))?\\s*(AM|PM)?";
const meetings = new RegExp(`\\b(${dayGroup})\\s*[·:]?\\s+${clock}(?:\\s*[-–—]\\s*${clock})?(?=$|[,;\\s])`, "gi");

function minutes(hour, minute = "0", period) {
  const h = Number(hour);
  const m = Number(minute);
  if (m > 59 || (period ? h < 1 || h > 12 : h > 23)) return null;
  return ((period ? (h % 12) + (period.toUpperCase() === "PM" ? 12 : 0) : h) * 60) + m;
}

function scheduledMeetings(schedule) {
  return [...(schedule || "").matchAll(meetings)].flatMap(([, names, hour, minute, period, endHour, endMinute, endPeriod]) => {
    let start = minutes(hour, minute, period || endPeriod);
    let end = endHour ? minutes(endHour, endMinute, endPeriod || period) : start;
    if (start === null || end === null) return [];
    // A single AM/PM marker usually applies to both clocks, with noon as the rollover.
    if (end < start && !period && endPeriod?.toUpperCase() === "PM") start -= 720;
    if (end < start && !endPeriod && period?.toUpperCase() === "AM") end += 720;
    if (end < start || (endHour && end === start)) return [];
    return (names.match(new RegExp(days, "gi")) || []).map(day => ({
      day: day.slice(0, 3).toLowerCase(), start, end,
    }));
  });
}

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

function completeSchedule(schedule) {
  if (!schedule || schedule.replace(meetings, "").replace(/[,;\s]/g, "")) return false;
  return [...schedule.matchAll(meetings)].every(([part]) =>
    scheduledMeetings(part).some(slot => slot.end > slot.start));
}

module.exports = { completeSchedule, conflictingSection, scheduledMeetings, missingPrerequisites };
