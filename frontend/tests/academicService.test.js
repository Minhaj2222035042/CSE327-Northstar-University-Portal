import { test } from "vitest";
import assert from "node:assert/strict";
import { migrateLegacyData } from "../src/services/migration.js";
import {
  updateAttendance,
  updateGrades,
} from "../src/services/academicService.js";

const fresh = () => migrateLegacyData({
  getItem: () => null,
});

const marks = {
  "2026001": "Present",
  "2026002": "Late",
  "2026003": "Absent",
  "2026004": "Present",
};

const grades = {
  "2026001": "A",
  "2026002": "B+",
  "2026003": "B",
  "2026004": "A-",
};

test("shared attendance supports late and editing", () => {
  let data = updateAttendance(
    fresh(), "F001", "CSE327-1", "2026-11-25", marks
  );

  data = updateAttendance(
    data, "F001", "CSE327-1", "2026-11-25",
    { ...marks, "2026002": "Present" }
  );

  assert.equal(data.attendance.length, 1);
  assert.equal(data.attendance[0].marks["2026002"], "Present");
});

test("shared attendance rejects unassigned faculty", () => {
  assert.throws(() => updateAttendance(
    fresh(), "F002", "CSE327-1", "2026-11-25", marks
  ));
});

test("shared grade drafts remain unpublished", () => {
  const data = updateGrades(
    fresh(), "F001", "CSE327-1", grades
  );

  assert.equal(data.draftGrades.length, 1);
  assert.equal(data.publishedGrades.length, 0);
});

test("incomplete grades cannot be published", () => {
  assert.throws(() => updateGrades(
    fresh(), "F001", "CSE327-1",
    { "2026001": "A" }, true
  ));
});

test("published grades lock academic records", () => {
  const data = updateGrades(
    fresh(), "F001", "CSE327-1", grades, true
  );

  assert.equal(data.publishedGrades.length, 1);

  assert.throws(() => updateGrades(
    data, "F001", "CSE327-1", grades
  ));

  assert.throws(() => updateAttendance(
    data, "F001", "CSE327-1", "2026-11-25", marks
  ));
});
