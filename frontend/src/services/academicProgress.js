import { dayKeys, scheduledMeetings } from "../../../shared/schedule.mjs";
import { gradeTotals, numeric } from "../../../shared/grades.mjs";
import { semesterName, semesterOrder, compareSemesters } from "../../../shared/semesters.mjs";
export {gradeTotals, numeric, semesterName, semesterOrder, compareSemesters};

export function getAcademicProgress(courses, grades, summary) {
  const table = new Map();
  const byId = new Map(courses.map(course => [course.id, course]));
  const getTerm = value => {
    const semester = semesterName(value);
    if (!table.has(semester)) table.set(semester, { semester, courses: [], grades: [], official: null });
    return table.get(semester);
  };
  for (const course of courses) getTerm(course.semester).courses.push(course);
  for (const grade of grades) {
    const term = semesterName(grade.semester);
    getTerm(term === "Unspecified" ? byId.get(grade.id)?.semester : term).grades.push(grade);
  }
  for (const item of summary?.semesters ?? []) getTerm(item.semester).official = item;

  const terms = [...table.values()].sort((a, b) => compareSemesters(a.semester, b.semester));
  let credits = 0, quality = 0, completeTrend = true;
  for (const term of terms) {
    const totals = gradeTotals(term.grades);
    const officialCredits = numeric(term.official?.gradedCredits);
    term.gpa = term.official ? numeric(term.official.gpa) : totals.gpa;
    term.gradedCredits = officialCredits ?? (totals.valid ? totals.gradedCredits : null);
    term.completedCredits = numeric(term.official?.completedCredits) ?? (totals.valid ? totals.completedCredits : null);
    term.cgpa = null;
    if (semesterOrder(term.semester) === null) continue;
    // An official cumulative value, when provided, takes precedence.
    const officialCumulative = numeric(term.official?.cgpa);
    if (!totals.valid || (officialCredits !== null && Math.abs(officialCredits - totals.gradedCredits) > 0.00001)
        || (term.gpa !== null && totals.gpa === null)) completeTrend = false;
    if (term.grades.length || officialCredits > 0) {
      credits += totals.gradedCredits;
      quality += totals.qualityPoints;
      term.cgpa = officialCumulative ?? (completeTrend && credits ? quality / credits : null);
    }
  }

  const all = gradeTotals(grades);
  return {
    terms,
    cgpa: summary ? numeric(summary.cgpa) : all.gpa,
    completedCredits: numeric(summary?.completedCredits) ?? (all.valid ? all.completedCredits : null),
    gradedCredits: numeric(summary?.gradedCredits) ?? (all.valid ? all.gradedCredits : null),
    unknownTermResults: terms.some(term => semesterOrder(term.semester) === null && (term.grades.length > 0 || term.gpa !== null)),
  };
}

export function attendanceTotals(records) {
  const total = records.reduce((sum, record) => sum + (record.total || 0), 0);
  const present = records.reduce((sum, record) => sum + (record.present || 0), 0);
  const late = records.reduce((sum, record) => sum + (record.late || 0), 0);
  return { total, present, late, absent: Math.max(0, total - present - late), percent: total ? 100 * (present + late) / total : null };
}

export function sectionMeetings(section) {
  return section.meetings?.length ? section.meetings : scheduledMeetings(section.schedule);
}

export function weeklyRoutine(sections) {
  const weekdays = dayKeys;
  const scheduled = [], unscheduled = [];
  for (const section of sections) {
    const meetings = sectionMeetings(section).filter(meeting => {
      const start = numeric(meeting.start);
      return weekdays.includes(String(meeting.day).toLowerCase()) && start !== null && start >= 0 && start < 1440;
    });
    if (!meetings.length) {
      unscheduled.push(section);
      continue;
    }
    for (const meeting of meetings) {
      const start = numeric(meeting.start), end = numeric(meeting.end);
      scheduled.push({ section, day: String(meeting.day).toLowerCase(), start, end: end !== null && end > start && end <= 1440 ? end : null });
    }
  }
  scheduled.sort((a, b) => weekdays.indexOf(a.day) - weekdays.indexOf(b.day) || a.start - b.start || a.section.code.localeCompare(b.section.code));
  return { scheduled, unscheduled };
}

export const formatGpa = value => numeric(value) === null ? "N/A" : Number(value).toFixed(2);
