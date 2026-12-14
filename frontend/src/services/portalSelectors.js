import { gradePoints } from "./academicPolicy.js";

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
    ).map(a => ({ date: a.date, status: a.marks[studentId] }))
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      ...section,
      sessions,
      total: sessions.length,
      late: sessions.filter(
        a => a.status === "Late"
      ).length,
      present: sessions.filter(
        a => a.status === "Present"
      ).length,
    };
  });
}

export function getStudentGrades(data, studentId) {
  const scale = data.gradePoints ?? gradePoints;
  return getEnrolledSections(data, studentId)
    .flatMap(section => {
      const record = data.publishedGrades.find(
        g => g.sectionId === section.id
      );

      const grade = record?.grades?.[studentId];

      if (!Object.hasOwn(scale, grade)) return [];

      return [{
        ...section,
        grade,
        point: scale[grade],
        semester: record.semester || "Unspecified",
      }];
    });
}
