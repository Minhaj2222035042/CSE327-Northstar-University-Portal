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

export const weekdays = [
  { id: 'sun', label: 'Sunday' }, { id: 'mon', label: 'Monday' }, { id: 'tue', label: 'Tuesday' },
  { id: 'wed', label: 'Wednesday' }, { id: 'thu', label: 'Thursday' }, { id: 'fri', label: 'Friday' },
  { id: 'sat', label: 'Saturday' },
];

function campusTime(now) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(now);
  const part = type => parts.find(item => item.type === type)?.value;
  return { day: part('weekday')?.toLowerCase(), minute: Number(part('hour')) * 60 + Number(part('minute')) };
}

export const campusWeekday = (now = new Date()) => campusTime(now).day;

export function weeklyTimetable(sections) {
  const active = sections.filter(section => section.active);
  const entries = active.flatMap(section => (section.meetings || []).map(meeting => ({ ...meeting, section })));
  const days = weekdays.map(day => ({
    ...day,
    meetings: entries.filter(meeting => meeting.day === day.id)
      .sort((first, second) => first.start - second.start || first.section.code.localeCompare(second.section.code)),
  }));
  return { days, unscheduled: active.filter(section => !section.meetings?.length) };
}

export function upcomingClasses(sections, now = new Date()) {
  const current = campusTime(now);
  const { days } = weeklyTimetable(sections);
  const today = days.findIndex(day => day.id === current.day);
  return days.flatMap((day, index) => day.meetings.map(meeting => {
    const daysAhead = (index - today + 7) % 7;
    const delay = daysAhead * 1440 + meeting.start - current.minute;
    return { ...meeting, dayLabel: day.label, minutesUntil: delay < 0 ? delay + 10080 : delay };
  })).sort((first, second) => first.minutesUntil - second.minutesUntil).slice(0, 3);
}

function formatClock(minutes) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatMeetingTime({ start, end }) {
  return end > start ? `${formatClock(start)} – ${formatClock(end)}` : formatClock(start);
}

export function tuitionSummary(data) {
  const invoices = data.studentInvoices ?? [];
  const payments = data.studentPayments ?? [];
  const hasLedger = data.capabilities?.invoices;
  return {
    payable: hasLedger ? invoices.reduce((sum, invoice) => sum + invoice.amount, 0) : null,
    paid: payments.filter(payment => payment.status === 'Verified').reduce((sum, payment) => sum + payment.amount, 0),
    outstanding: hasLedger ? invoices.filter(invoice => invoice.status === 'Pending')
      .reduce((sum, invoice) => sum + invoice.amount, 0) : null,
  };
}

const currency = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', currencyDisplay: 'code' });
export const formatTuition = amount => amount == null ? 'Unavailable' : currency.format(amount);
