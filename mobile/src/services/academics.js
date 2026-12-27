import { enrolledSections, studentAttendance } from '../../../shared/records.js';

export { enrolledSections, studentAttendance };
export const seats = section => Math.max(0, section.capacity - section.enrolled);
export const attendancePercent = (present, total) => total ? `${(100 * present / total).toFixed(1)}%` : 'No marks';

export function publishedGrades(data, studentId) {
  const sections = new Map(enrolledSections(data, studentId).map(section => [section.id, section]));
  return data.publishedGrades.flatMap(row => {
    const section = sections.get(row.sectionId);
    const grade = row.grades[studentId];
    if (!section || !Object.hasOwn(data.gradePoints, grade)) return [];
    return [{ section, grade, points: data.gradePoints[grade], semester: row.semester || 'Unspecified' }];
  });
}

export function homeRecords(data, studentId) {
  const profile = data?.students.find(row => row.id === studentId);
  const sections = data ? enrolledSections(data, studentId) : [];
  const terms = [...new Set(sections.filter(row => row.active).map(row => row.semester).filter(Boolean))];
  const attendance = data ? studentAttendance(data, studentId, sections) : [];
  const academic = data?.academicSummaries.find(row => row.studentId === studentId);
  const termGpa = terms.length === 1 ? academic?.semesters.find(row => row.semester === terms[0])?.gpa : null;
  return { profile, sections, terms, attendance, academic, termGpa };
}
