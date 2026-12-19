import { test } from "vitest";
import assert from "node:assert/strict";
import {
  attendanceTotals, compareSemesters, formatGpa, getAcademicProgress,
  gradeTotals, semesterName, weeklyRoutine,
} from "../src/services/academicProgress.js";

test("normalizes abbreviated terms and sorts dated semesters chronologically", () => {
  assert.equal(semesterName("summer26"), "Summer 2026");
  assert.deepEqual(["Fall 2026", "Unspecified", "Spring 2026", "Fall 2025", "Summer 2026"].sort(compareSemesters),
    ["Fall 2025", "Spring 2026", "Summer 2026", "Fall 2026", "Unspecified"]);
});

test("historical CGPA is weighted by credit hours, not mean semester GPA", () => {
  const grades = [
    { id: "a", semester: "Fall 2025", credits: 3, grade: "A", point: 4 },
    { id: "b", semester: "Spring 2026", credits: 1, grade: "B", point: 3 },
  ];
  const progress = getAcademicProgress([], grades);
  assert.equal(progress.terms[0].cgpa, 4);
  assert.equal(progress.terms[1].gpa, 3);
  assert.equal(progress.terms[1].cgpa, 3.75);
  assert.equal(progress.cgpa, 3.75);
});

test("official academic summary overrides headline values", () => {
  const progress = getAcademicProgress([], [], {
    cgpa: 3.57, completedCredits: 84, gradedCredits: 87,
    semesters: [{ semester: "Spring 2026", gpa: 3.8, gradedCredits: 12, cgpa: 3.57 }],
  });
  assert.equal(progress.cgpa, 3.57);
  assert.equal(progress.completedCredits, 84);
  assert.equal(progress.terms[0].cgpa, 3.57);
});

test("F is graded but does not earn completed credits", () => {
  const totals = gradeTotals([
    { credits: 3, grade: "F", point: 0 },
    { credits: 3, grade: "B", point: 3 },
  ]);
  assert.equal(totals.gradedCredits, 6);
  assert.equal(totals.completedCredits, 3);
  assert.equal(totals.gpa, 1.5);
});

test("empty and incomplete grades are not fabricated as zero GPA", () => {
  const progress = getAcademicProgress([{ id: "a", semester: "Fall 2026" }], []);
  assert.equal(progress.cgpa, null);
  assert.equal(progress.terms[0].gpa, null);
  assert.equal(gradeTotals([{ credits: null, point: 4 }]).gpa, null);
  assert.equal(formatGpa(null), "N/A");
  assert.equal(formatGpa(0), "0.00");
});

test("unknown semester results stay outside historical trend", () => {
  const progress = getAcademicProgress([], [
    { id: "a", semester: "Fall 2025", credits: 3, grade: "A", point: 4 },
    { id: "b", semester: "Unknown term", credits: 3, grade: "B", point: 3 },
  ]);
  assert.equal(progress.cgpa, 3.5);
  assert.equal(progress.terms[0].cgpa, 4);
  assert.equal(progress.terms[1].cgpa, null);
  assert.equal(progress.unknownTermResults, true);
});

test("missing grade semester falls back to matching section term", () => {
  const progress = getAcademicProgress([{ id: "a", semester: "Summer 2026" }], [
    { id: "a", semester: "Unspecified", credits: 3, grade: "A", point: 4 },
  ]);
  assert.equal(progress.terms.length, 1);
  assert.equal(progress.terms[0].semester, "Summer 2026");
  assert.equal(progress.terms[0].gpa, 4);
});

test("missing course-grade records prevent inventing historical CGPA", () => {
  const progress = getAcademicProgress([], [
    { id: "b", semester: "Spring 2026", credits: 3, grade: "A", point: 4 },
  ], { cgpa: 3.5, semesters: [{ semester: "Fall 2025", gpa: 3, gradedCredits: 3 }] });
  assert.equal(progress.terms[0].cgpa, null);
  assert.equal(progress.terms[1].cgpa, null);
  assert.equal(progress.cgpa, 3.5);
});

test("attendance keeps late distinct and empty results unavailable", () => {
  assert.deepEqual(attendanceTotals([{ total: 8, present: 5, late: 2 }]), {
    total: 8, present: 5, late: 2, absent: 1, percent: 62.5,
  });
  assert.equal(attendanceTotals([]).percent, null);
});

test("routine sorts individual meetings and preserves unstructured schedule as fallback", () => {
  const a = { id: "a", code: "CSE327", meetings: [{ day: "tue", start: 660, end: 750 }, { day: "sun", start: 660 }] };
  const b = { id: "b", code: "CSE331", meetings: [{ day: "sun", start: 480, end: 570 }] };
  const c = { id: "c", code: "MAT350", schedule: "Mon / Wed" };
  const routine = weeklyRoutine([a, b, c]);
  assert.deepEqual(routine.scheduled.map(row => [row.section.id, row.day]), [["b", "sun"], ["a", "sun"], ["a", "tue"]]);
  assert.deepEqual(routine.unscheduled, [c]);
  assert.equal(routine.scheduled[1].end, null);
});
