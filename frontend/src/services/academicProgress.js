// Keep this calculation independent of React so it can be unit-tested.
export function numeric(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function semesterName(value) {
  const text = String(value ?? "").trim();
  if (!text || text.toLowerCase() === "unspecified") return "Unspecified";
  const match = /^(spring|summer|fall|autumn|winter)[\s-]*(\d{2}|\d{4})$/i.exec(text);
  if (!match) return text;
  const season = match[1].toLowerCase() === "autumn" ? "fall" : match[1].toLowerCase();
  const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
  return season[0].toUpperCase() + season.slice(1) + " " + year;
}

export function semesterOrder(value) {
  const match = /^(Spring|Summer|Fall|Winter) (\d{4})$/.exec(semesterName(value));
  if (!match) return null;
  return Number(match[2]) * 4 + ["Spring", "Summer", "Fall", "Winter"].indexOf(match[1]);
}

export function compareSemesters(a, b) {
  const x = semesterOrder(a), y = semesterOrder(b);
  if (x === null || y === null) return x === y ? a.localeCompare(b) : x === null ? 1 : -1;
  return x - y;
}

export function gradeTotals(records) {
  let gradedCredits = 0, completedCredits = 0, qualityPoints = 0;
  let valid = true;
  for (const record of records) {
    const credits = numeric(record.credits), point = numeric(record.point);
    if (credits === null || credits <= 0 || point === null || point < 0 || point > 4) {
      valid = false;
      continue;
    }
    gradedCredits += credits;
    qualityPoints += credits * point;
    if (record.grade !== "F") completedCredits += credits;
  }
  return {
    valid, gradedCredits, completedCredits, qualityPoints,
    gpa: valid && gradedCredits ? qualityPoints / gradedCredits : null,
  };
}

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
  return { total, present, late, absent: Math.max(0, total - present - late), percent: total ? 100 * present / total : null };
}

export function weeklyRoutine(sections) {
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const dayMap = {
    ST: ["sun", "tue"],
    MW: ["mon", "wed"],
    RA: ["thu", "sat"],
  };

  const scheduled = [], unscheduled = [];

  const toMinutes = (hour, minute, period) =>
    (Number(hour) % 12 + (period.toUpperCase() === "PM" ? 12 : 0)) * 60
    + Number(minute);

  for (const section of sections) {
    let meetings = (section.meetings ?? []).filter(meeting => {
      const start = numeric(meeting.start);
      return weekdays.includes(String(meeting.day).toLowerCase())
        && start !== null && start >= 0 && start < 1440;
    });

    if (!meetings.length) {
    const match = String(section.schedule || section.time || "").match(
  /\b(ST|MW|RA)\s+(\d{1,2}):(\d{2})\s*(AM|PM)\s*[-\u2013\u2014]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i
);

      if (match) {
        meetings = dayMap[match[1].toUpperCase()].map(day => ({
          day,
          start: toMinutes(match[2], match[3], match[4]),
          end: toMinutes(match[5], match[6], match[7]),
        }));
      }
    }

    if (!meetings.length) {
      unscheduled.push(section);
      continue;
    }

    for (const meeting of meetings) {
      const start = numeric(meeting.start);
      const end = numeric(meeting.end);

      scheduled.push({
        section,
        day: String(meeting.day).toLowerCase(),
        start,
        end: end !== null && end > start && end <= 1440 ? end : null,
      });
    }
  }

  scheduled.sort((a, b) =>
    weekdays.indexOf(a.day) - weekdays.indexOf(b.day)
    || a.start - b.start
    || a.section.code.localeCompare(b.section.code)
  );

  return { scheduled, unscheduled };
}

export const formatGpa = value => numeric(value) === null ? "N/A" : Number(value).toFixed(2);
