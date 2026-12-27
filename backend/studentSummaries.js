const { gradePoints, gradeTotals } = require("../shared/grades.mjs");
const { summaryRows } = require("./repositories/studentRecords");

function attendance(row) {
  const present = Number(row.present), absent = Number(row.absent), completed = Number(row.completed);
  const marked = present + absent;
  return { ...row, present, absent, completed, unmarked: completed - marked,
    remaining: row.planned == null ? null : Math.max(0, row.planned - completed),
    percentage: marked ? 100 * present / marked : null };
}

function results(rows) {
  let points = 0, credits = 0, cumulativeEarned = 0;
  const history = [];
  for (const [semester, courses] of Map.groupBy(rows, row => row.semester)) {
    if (courses.some(c => !Object.hasOwn(gradePoints, c.grade) || c.credits == null)) continue;
    const totals = gradeTotals(courses.filter(c=>Number(c.credits)>0));
    if (totals.gpa === null) continue;
    const { gradedCredits:attempted, qualityPoints:quality, completedCredits:earned } = totals;
    points += quality;
    credits += attempted;
    cumulativeEarned += earned;
    const previous = history.at(-1);
    const gpa = totals.gpa, cgpa = points / credits;
    history.push({ semester, gpa, cgpa, earned, cumulativeEarned,
      gpaChange: previous ? gpa - previous.gpa : null,
      cgpaChange: previous ? cgpa - previous.cgpa : null });
  }
  return history;
}

async function summary(db, id, kind, semester) {
  if (kind === "attendance" && semester !== undefined &&
      (typeof semester !== "string" || !/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(semester) || semester !== semester.trim())) {
    throw Object.assign(new Error("Invalid semester."), { status: 400 });
  }
  const rows = await summaryRows(db, id, kind, semester);
  return kind === "result" ? results(rows) : rows.map(attendance);
}
module.exports = { summary, results, attendance };
