import { initialAdminData, initialFacultyPayments } from "./seedData.js";

import { createEmptyStore } from "./portalStore.js";
import { faculty, sections, emptyRecords } from "./faculty.js";

export const LEGACY_FACULTY_KEY = "northstar.faculty.v1";
export const LEGACY_ADMIN_KEY = "northstar.admin.v1";

function readLegacy(storage, key, fallback) {
  const raw = storage.getItem(key);
  return raw === null ? fallback : JSON.parse(raw);
}

export function migrateLegacyData(
  storage = globalThis.localStorage
) {
  const data = createEmptyStore();

  const academic = readLegacy(
    storage,
    LEGACY_FACULTY_KEY,
    emptyRecords()
  );

  const admin = readLegacy(
    storage,
    LEGACY_ADMIN_KEY,
    structuredClone(initialAdminData)
  );

  data.faculty = [
    { ...faculty },
    { id: "F002", name: "Demo Faculty Two" },
    { id: "F003", name: "Demo Faculty Three" },
  ];

  for (const section of sections) {
    const { students, ...details } = section;

    data.sections.push({
      ...details,
      capacity: 30,
      active: true,
    });

    if (!data.courses.some(c => c.code === section.code)) {
      data.courses.push({
        id: section.code,
        code: section.code,
        title: section.title,
        credits: section.credits,
      });
    }

    for (const student of students) {
      if (!data.students.some(s => s.id === student.id)) {
        data.students.push({ ...student });
      }

      data.enrollments.push({
        id: `${section.id}:${student.id}`,
        sectionId: section.id,
        studentId: student.id,
      });
    }
  }

  for (const item of admin.sections) {
    const existing = data.sections.find(
      s => s.code === item.code &&
        String(s.section) === String(item.section)
    );

    const teacher = data.faculty.find(
      f => f.name === item.teacher
    );

    if (item.teacher && !teacher) {
      throw new Error(`Unknown faculty: ${item.teacher}`);
    }

    const updated = {
      ...existing,
      ...item,
      id: existing?.id || item.id,
      facultyId: teacher?.id || null,
      legacyAdminId: item.id,
    };

    if (existing) {
      Object.assign(existing, updated);
    } else {
      data.sections.push(updated);
    }

    if (!data.courses.some(c => c.code === item.code)) {
      data.courses.push({
        id: item.code,
        code: item.code,
        title: item.title,
        credits: null,
      });
    }
  }

  data.attendance = Object.values(academic.sessions);

  for (const [sectionId, record] of Object.entries(
    academic.grades
  )) {
    if (record.draft) {
      data.draftGrades.push({
        sectionId,
        grades: record.draft,
      });
    }

    if (record.published) {
      data.publishedGrades.push({
        sectionId,
        grades: record.published,
        publishedAt: record.publishedAt,
      });
    }
  }

  data.studentPayments = admin.payments.map(
    payment => ({ ...payment })
  );

  for (const payment of data.studentPayments) {
    if (!data.students.some(s => s.id === payment.studentId)) {
      data.students.push({
        id: payment.studentId,
        name: payment.student,
      });
    }
  }

  data.activityHistory = [
    ...academic.history.map(entry => ({
      ...entry,
      source: "Faculty",
      timestamp: entry.at,
    })),
    ...admin.history.map(entry => ({
      ...entry,
      source: "Admin",
      timestamp: entry.at,
    })),
  ].sort((a, b) =>
    String(b.timestamp).localeCompare(String(a.timestamp))
  );

  data.facultyPayments = initialFacultyPayments.map(payment => ({ ...payment, facultyId: "F001" }));
  return data;
}


