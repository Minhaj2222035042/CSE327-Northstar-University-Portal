import { gradePoints, localDate } from "./faculty.js";
import { getAssignedSections } from "./portalSelectors.js";

function validateSection(data, facultyId, sectionId) {
  const section = getAssignedSections(data, facultyId)
    .find(s => s.id === sectionId);

  if (!section) {
    throw new Error("Section is not assigned to this faculty.");
  }

  if (!section.students.length) {
    throw new Error("No enrolled students.");
  }

  return section;
}

export function updateAttendance(
  data, facultyId, sectionId, date, marks
) {
  const section = validateSection(data, facultyId, sectionId);

  const parsed = new Date(`${date}T12:00:00Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date ||
    date > localDate()
  ) {
    throw new Error("Choose a valid session date.");
  }

  if (data.publishedGrades.some(g => g.sectionId === sectionId)) {
    throw new Error("Attendance is locked after grade publication.");
  }

  if (
    Object.keys(marks).length !== section.students.length ||
    section.students.some(s =>
      !["Present", "Late", "Absent"].includes(marks[s.id])
    )
  ) {
    throw new Error("Mark attendance for every enrolled student.");
  }

  const record = {
    sectionId,
    date,
    marks: { ...marks },
  };

  return {
    ...data,
    attendance: [
      ...data.attendance.filter(a =>
        !(a.sectionId === sectionId && a.date === date)
      ),
      record,
    ],
  };
}

export function updateGrades(
  data, facultyId, sectionId, grades, publish = false
) {
  const section = validateSection(data, facultyId, sectionId);

  if (data.publishedGrades.some(g => g.sectionId === sectionId)) {
    throw new Error("Published grades are locked.");
  }

  if (
    Object.keys(grades).some(id =>
      !section.students.some(s => s.id === id)
    )
  ) {
    throw new Error("Unknown student in grade submission.");
  }

  if (
    Object.values(grades).some(g =>
      g !== "" && !Object.hasOwn(gradePoints, g)
    )
  ) {
    throw new Error("Invalid grade.");
  }

  if (
    publish &&
    section.students.some(s =>
      !Object.hasOwn(gradePoints, grades[s.id])
    )
  ) {
    throw new Error("Assign grades to all students before publishing.");
  }

  const record = {
    sectionId,
    grades: { ...grades },
  };

  return {
    ...data,
    draftGrades: [
      ...data.draftGrades.filter(g => g.sectionId !== sectionId),
      record,
    ],
    publishedGrades: publish
      ? [
          ...data.publishedGrades.filter(
            g => g.sectionId !== sectionId
          ),
          {
            ...record,
            publishedAt: new Date().toISOString(),
          },
        ]
      : data.publishedGrades,
  };
}
