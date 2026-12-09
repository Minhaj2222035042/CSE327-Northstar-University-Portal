import { gradePoints } from "./faculty.js";

export function getFacultyProfile(data, facultyId) {
  return data.faculty.find(f => f.id === facultyId);
}

export function getStudentProfile(data, studentId) {
  return data.students.find(s => s.id === studentId);
}

export function getRoster(data, sectionId) {
  const ids = data.enrollments
    .filter(e => e.sectionId === sectionId)
    .map(e => e.studentId);

  return data.students.filter(s => ids.includes(s.id));
}

export function getAssignedSections(data, facultyId) {
  return data.sections
    .filter(s => s.facultyId === facultyId && s.active !== false)
    .map(s => ({
      ...s,
      students: getRoster(data, s.id),
    }));
}

export function getEnrolledSections(data, studentId) {
  const ids = data.enrollments
    .filter(e => e.studentId === studentId)
    .map(e => e.sectionId);

  return data.sections.filter(s => ids.includes(s.id));
}

export function getStudentAttendance(data, studentId) {
  return getEnrolledSections(data, studentId).map(section => {
    const sessions = data.attendance.filter(
      a => a.sectionId === section.id &&
        Object.hasOwn(a.marks, studentId)
    );

    return {
      ...section,
      total: sessions.length,
      late: sessions.filter(
        a => a.marks[studentId] === "Late"
      ).length,
      present: sessions.filter(
        a => a.marks[studentId] === "Present"
      ).length,
    };
  });
}

export function getStudentGrades(data, studentId) {
  return getEnrolledSections(data, studentId)
    .flatMap(section => {
      const record = data.publishedGrades.find(
        g => g.sectionId === section.id
      );

      const grade = record?.grades?.[studentId];

      if (!Object.hasOwn(gradePoints, grade)) return [];

      return [{
        ...section,
        grade,
        point: gradePoints[grade],
        semester: record.semester || "Unspecified",
      }];
    });
}
