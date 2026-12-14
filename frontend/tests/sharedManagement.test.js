import { test } from "vitest";
import assert from "node:assert/strict";
import { migrateLegacyData } from "../src/services/migration.js";
import {
  registerCourse,
  dropCourse,
} from "../src/services/registrationService.js";
import {
  saveSection,
  assignFaculty,
  reviewPayment,
} from "../src/services/adminService.js";

const fresh = () => migrateLegacyData({
  getItem: () => null,
});

test("student registration updates shared enrollment", () => {
  const data = registerCourse(
    fresh(), "2026004", "CSE331-2"
  );

  assert.equal(data.enrollments.length, 8);
});

test("duplicate registration is rejected", () => {
  assert.throws(() => registerCourse(
    fresh(), "2026001", "CSE327-1"
  ));
});

test("student course drop updates enrollment", () => {
  const data = dropCourse(
    fresh(), "2026004", "CSE327-1"
  );

  assert.equal(data.enrollments.length, 6);
});

test("admin can create a section", () => {
  const data = saveSection(fresh(), {
    code: "CSE400",
    title: "Demo Course",
    section: "1",
    capacity: 30,
  });

  assert.equal(data.sections.length, 3);
});

test("admin faculty assignment updates shared section", () => {
  const data = assignFaculty(
    fresh(), "CSE327-1", "F002"
  );

  assert.equal(
    data.sections.find(s => s.id === "CSE327-1").facultyId,
    "F002"
  );
});

test("payment verification updates student payment record", () => {
  const data = reviewPayment(
    fresh(), "PAY-101", "Verified",
    "Demo payment checked",
    { name: "Demo Admin" }
  );

  assert.equal(
    data.studentPayments.find(p => p.id === "PAY-101").status,
    "Verified"
  );
});

test("registration is blocked after attendance starts", () => {
  const data = fresh();

  data.attendance.push({
    sectionId: "CSE331-2",
    date: "2026-11-30",
    marks: { "2026001": "Present" },
  });

  assert.throws(() =>
    registerCourse(data, "2026004", "CSE331-2"),
    /Registration is closed/
  );
});

test("registration is blocked after grade entry starts", () => {
  const data = fresh();

  data.draftGrades.push({
    sectionId: "CSE331-2",
    grades: { "2026001": "A" },
  });

  assert.throws(() =>
    registerCourse(data, "2026004", "CSE331-2"),
    /Registration is closed/
  );
});

test("registration is blocked after grade publication", () => {
  const data = fresh();

  data.publishedGrades.push({
    sectionId: "CSE331-2",
    grades: { "2026001": "A" },
  });

  assert.throws(() =>
    registerCourse(data, "2026004", "CSE331-2"),
    /Registration is closed/
  );
});
