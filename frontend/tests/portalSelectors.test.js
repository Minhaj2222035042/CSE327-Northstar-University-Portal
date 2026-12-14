import { test } from "vitest";
import assert from "node:assert/strict";

import { migrateLegacyData } from "../src/services/migration.js";

import {
  getAssignedSections,
  getRoster,
  getEnrolledSections,
  getStudentAttendance,
  getStudentGrades,
} from "../src/services/portalSelectors.js";

const fresh = () => migrateLegacyData({
  getItem: () => null,
});

test("faculty context filters assigned sections", () => {
  const data = fresh();

  assert.equal(getAssignedSections(data, "F001").length, 2);
  assert.equal(getAssignedSections(data, "F002").length, 0);
});

test("faculty reassignment changes assigned sections", () => {
  const data = fresh();

  data.sections[0].facultyId = "F002";

  assert.equal(getAssignedSections(data, "F001").length, 1);
  assert.equal(getAssignedSections(data, "F002").length, 1);
});

test("roster follows enrollment records", () => {
  const data = fresh();

  assert.equal(getRoster(data, "CSE327-1").length, 4);
  assert.equal(getRoster(data, "CSE331-2").length, 3);
});

test("student context filters enrolled sections", () => {
  const data = fresh();

  assert.equal(getEnrolledSections(data, "2026001").length, 2);
  assert.equal(getEnrolledSections(data, "2026004").length, 1);
});

test("student attendance uses selected student", () => {
  const data = fresh();

  data.attendance.push({
    sectionId: "CSE327-1",
    date: "2026-11-25",
    marks: {
      "2026001": "Present",
      "2026002": "Absent",
    },
  });

  assert.equal(getStudentAttendance(data, "2026001")[0].present, 1);
  assert.equal(getStudentAttendance(data, "2026002")[0].present, 0);
});

test("student grades expose published grades only", () => {
  const data = fresh();

  data.draftGrades.push({
    sectionId: "CSE327-1",
    grades: { "2026001": "A" },
  });

  assert.equal(getStudentGrades(data, "2026001").length, 0);

  data.publishedGrades.push({
    sectionId: "CSE327-1",
    grades: { "2026001": "B+" },
  });

  assert.equal(getStudentGrades(data, "2026001")[0].grade, "B+");
  assert.equal(getStudentGrades(data, "2026002").length, 0);
});
