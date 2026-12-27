export const dayNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export const dayKeys = dayNames.map(name=>name.slice(0,3).toLowerCase());
const compact = "SMTWRFA";
const days = "Sun(?:day)?|Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?|[SMTWRFA]{1,7}";
const dayGroup = `(?:${days})(?:\\s*(?:[/,&+]|and)\\s*(?:${days}))*`;
const clock = "(\\d{1,2})(?::(\\d{2}))?\\s*(AM|PM)?";
const meetings = new RegExp(`\\b(${dayGroup})\\s*[·:]?\\s+${clock}(?:\\s*[-–—]\\s*${clock})?(?=$|[,;\\s])`, "gi");

function minutes(hour, minute = "0", period) {
  const h = Number(hour);
  const m = Number(minute);
  if (m > 59 || (period ? h < 1 || h > 12 : h > 23)) return null;
  return ((period ? (h % 12) + (period.toUpperCase() === "PM" ? 12 : 0) : h) * 60) + m;
}

export function scheduledMeetings(schedule) {
  if (typeof schedule !== "string") return [];
  return [...(schedule || "").matchAll(meetings)].flatMap(([, names, hour, minute, period, endHour, endMinute, endPeriod]) => {
    let start = minutes(hour, minute, period || endPeriod);
    let end = endHour ? minutes(endHour, endMinute, endPeriod || period) : start;
    if (start === null || end === null) return [];
    // A single AM/PM marker usually applies to both clocks, with noon as the rollover.
    if (end < start && !period && endPeriod?.toUpperCase() === "PM") start -= 720;
    if (end < start && !endPeriod && period?.toUpperCase() === "AM") end += 720;
    if (end < start || (endHour && end === start)) return [];
    const codes = names.split(/\s*(?:[/,&+]|and)\s*/i).flatMap(token => {
      const key = token.slice(0,3).toLowerCase();
      return dayKeys.includes(key) ? [key] : [...token.toUpperCase()].map(letter => dayKeys[compact.indexOf(letter)]);
    });
    return [...new Set(codes)].map(day => ({ day, start, end }));
  });
}

export function completeSchedule(schedule) {
  if (typeof schedule !== "string" || !schedule.trim() || schedule.replace(meetings, "").replace(/[,;\s]/g, "")) return false;
  return scheduledMeetings(schedule).length > 0 && [...schedule.matchAll(meetings)].every(([part]) =>
    scheduledMeetings(part).some(slot => slot.end > slot.start));
}
