export const enrolledSections = (data, studentId) => {
  const ids = new Set(data.enrollments.filter(row => row.studentId === studentId).map(row => row.sectionId));
  return data.sections.filter(section => ids.has(section.id));
};

export function studentAttendance(data, studentId, sections = enrolledSections(data, studentId)) {
  const bySection = new Map(sections.map(section => [section.id, []]));
  for (const { sectionId, marks, date } of data.attendance) {
    if (bySection.has(sectionId) && Object.hasOwn(marks, studentId)) {
      bySection.get(sectionId).push({ date, status: marks[studentId] });
    }
  }
  return sections.map(section => {
    const sessions = bySection.get(section.id).sort((a, b) => b.date.localeCompare(a.date));
    const count = status => sessions.filter(row => row.status === status).length;
    return { section, sessions, present: count('Present'), late: count('Late'), absent: count('Absent') };
  });
}
