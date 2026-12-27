export const gradePoints = Object.freeze({
  A: 4,
  "A-": 3.7,
  "B+": 3.3,
  B: 3,
  "B-": 2.7,
  "C+": 2.3,
  C: 2,
  "C-": 1.7,
  "D+": 1.3,
  D: 1,
  F: 0,
});

export function numeric(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// Accumulate unrounded quality points. Only API and display boundaries round GPAs.
export function gradeTotals(records) {
  let gradedCredits = 0, completedCredits = 0, qualityPoints = 0;
  let valid = true;
  for (const record of records) {
    const credits = numeric(record.credits), point = numeric(record.point === undefined ? gradePoints[record.grade] : record.point);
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
