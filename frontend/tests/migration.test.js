import { test } from "vitest";
import assert from "node:assert/strict";

import {
  migrateLegacyData,
  LEGACY_ADMIN_KEY,
  LEGACY_FACULTY_KEY,
} from "../src/services/migration.js";

import {
  initialAdminData,
} from "../src/services/seedData.js";

test("fresh migration includes all default records", () => {
  const data = migrateLegacyData({
    getItem: () => null,
  });

  assert.equal(data.version, 2);
  assert.equal(data.students.length, 4);
  assert.equal(data.faculty.length, 3);
  assert.equal(data.sections.length, 2);
  assert.equal(data.enrollments.length, 7);
  assert.equal(data.studentPayments.length, 3);
});

test("migration preserves existing academic records", () => {
  const academic = {
    sessions: {
      "CSE327-1:2026-11-25": {
        sectionId: "CSE327-1",
        date: "2026-11-25",
        marks: {
          "2026001": "Present",
          "2026002": "Absent",
          "2026003": "Present",
          "2026004": "Present",
        },
      },
    },
    grades: {
      "CSE327-1": {
        draft: { "2026001": "A" },
        published: { "2026001": "B+" },
        publishedAt: "2026-11-25T10:00:00Z",
      },
    },
    history: [],
  };

  const data = migrateLegacyData({
    getItem: key =>
      key === LEGACY_FACULTY_KEY
        ? JSON.stringify(academic)
        : null,
  });

  assert.equal(data.attendance.length, 1);

  assert.equal(
    data.attendance[0].marks["2026001"],
    "Present"
  );

  assert.equal(
    data.draftGrades[0].grades["2026001"],
    "A"
  );

  assert.equal(
    data.publishedGrades[0].grades["2026001"],
    "B+"
  );
});

test("migration preserves admin payment and assignment changes", () => {
  const admin = structuredClone(initialAdminData);

  admin.payments[0].status = "Verified";
  admin.sections[0].teacher = "Demo Faculty Two";
  admin.sections[0].capacity = 40;

  const data = migrateLegacyData({
    getItem: key =>
      key === LEGACY_ADMIN_KEY
        ? JSON.stringify(admin)
        : null,
  });

  const section = data.sections.find(
    s => s.id === "CSE327-1"
  );

  assert.equal(section.facultyId, "F002");
  assert.equal(section.capacity, 40);
  assert.equal(section.legacyAdminId, "S1");

  assert.equal(
    data.studentPayments[0].status,
    "Verified"
  );
});

test("migration does not duplicate existing sections", () => {
  const data = migrateLegacyData({
    getItem: () => null,
  });

  const ids = data.sections.map(s => s.id);

  assert.equal(new Set(ids).size, ids.length);
  assert.equal(data.sections.length, 2);
});
