import { enrolledSections as getEnrolledSections, studentAttendance } from "../../../shared/records.js";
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

export { getEnrolledSections };

export function getStudentAttendance(data, studentId) {
  return studentAttendance(data, studentId).map(({ section, sessions, present, late }) => ({
    ...section, sessions, total: sessions.length, late, present,
  }));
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
