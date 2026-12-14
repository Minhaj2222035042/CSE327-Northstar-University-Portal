export const seats = section => Math.max(0, section.capacity - section.enrolled);
export const enrolledSections = (data, studentId) => {
  const ids = new Set(data.enrollments.filter(row => row.studentId === studentId).map(row => row.sectionId));
  return data.sections.filter(section => ids.has(section.id));
};

export const attendancePercent = (present, total) => total ? `${(100 * present / total).toFixed(1)}%` : 'No marks';

export function studentAttendance(data, studentId) {
  return enrolledSections(data, studentId).map(section => {
    const sessions = data.attendance.filter(row => row.sectionId === section.id && Object.hasOwn(row.marks, studentId))
      .map(row => ({ date: row.date, status: row.marks[studentId] })).reverse();
    const count = status => sessions.filter(row => row.status === status).length;
    return { section, sessions, present: count('Present'), late: count('Late'), absent: count('Absent') };
  });
}

export function publishedGrades(data, studentId) {
  const sections = new Map(enrolledSections(data, studentId).map(section => [section.id, section]));
  return data.publishedGrades.flatMap(row => {
    const section = sections.get(row.sectionId);
    const grade = row.grades[studentId];
    if (!section || !Object.hasOwn(data.gradePoints, grade)) return [];
    return [{ section, grade, points: data.gradePoints[grade], semester: row.semester || 'Unspecified' }];
  });
}

export function nextClass(sections, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(now);
  const part = type => parts.find(item => item.type === type)?.value;
  const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const day = weekdays.indexOf(part('weekday')?.toLowerCase());
  const minute = Number(part('hour')) * 60 + Number(part('minute'));
  return sections.filter(section => section.active).flatMap(section => (section.meetings || []).map(meeting => {
    const offset = (weekdays.indexOf(meeting.day) - day + 7) % 7;
    const delay = offset * 1440 + meeting.start - minute;
    return { section, delay: delay < 0 ? delay + 10080 : delay };
  })).sort((first, second) => first.delay - second.delay)[0]?.section;
}
