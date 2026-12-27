const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createClient } = require('../../src/api/client.js');
const { studentSession, validateCredentials } = require('../../src/auth/validation.js');
const { studentAttendance, attendancePercent, campusWeekday, formatMeetingTime, publishedGrades,
  tuitionSummary, upcomingClasses, weeklyTimetable } = require('../../src/utils/portal.js');

test('login validates credentials and mobile navigation only accepts a Student session', () => {
  assert.match(validateCredentials(' ', 'abc'), /Student ID/);
  assert.match(validateCredentials('123', ''), /password/);
  assert.equal(validateCredentials(' 123 ', 'password'), '');
  const token = 'a'.repeat(64);
  assert.throws(() => studentSession({ id: 'F001', role: 'Faculty' }, token), /student session/);
  assert.throws(() => studentSession({ id: '123', role: 'Student' }, 'unrecognized'), /student session/);
  assert.equal(studentSession({ id: '123', role: 'Student' }, token).user.id, '123');
});

test('API client serializes bearer requests and returns backend errors and deadlines', async () => {
  let sent;
  const request = createClient({
    baseUrl: 'https://example.test/api/',
    transport: async (url, options) => {
      sent = { url, ...options };
      return { ok: false, status: 409, json: async () => ({ success: false, message: 'Section is full.' }) };
    },
  });
  await assert.rejects(request('/registrations', { token: 'fake', method: 'POST', body: { sectionIds: ['1'] } }),
    { message: 'Section is full.', status: 409 });
  assert.equal(sent.url, 'https://example.test/api/registrations');
  assert.equal(sent.headers.Authorization, 'Bearer fake');
  assert.equal(sent.credentials, 'omit');
  assert.deepEqual(JSON.parse(sent.body), { sectionIds: ['1'] });
  for (const baseUrl of ['http://10.0.2.2:4000', 'http://10.0.2.2:4000/api']) {
    const client = createClient({ baseUrl, development: true, transport: async url => {
      assert.equal(url, 'http://10.0.2.2:4000/api/portal');
      return { ok: true, json: async () => ({ success: true }) };
    } });
    await client('/portal');
  }
  await assert.rejects(createClient({ baseUrl: 'http://10.0.2.2:4000/api' })('/portal'), /require HTTPS/);
  const offline = createClient({ baseUrl: 'http://10.0.2.2:4000/api', development: true, transport: async () => { throw new Error(); } });
  await assert.rejects(offline('/portal'), /Unable to reach/);
  const slow = createClient({ baseUrl: 'https://example.test', timeout: 5,
    transport: (_url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', reject, { once: true })) });
  await assert.rejects(slow('/portal'), /too long/);
});

test('selectors follow web attendance and published grades and find the next campus meeting', () => {
  const section = { id: 'SEC', active: true, meetings: [{ day: 'mon', start: 660, end: 720 }] };
  const data = {
    sections: [section],
    enrollments: [{ studentId: 'student', sectionId: 'SEC' }],
    attendance: [
      { sectionId: 'SEC', date: '2026-12-01', marks: { student: 'Late' } },
      { sectionId: 'SEC', date: '2026-12-02', marks: { student: 'Present' } },
      { sectionId: 'SEC', date: '2026-12-03', marks: { other: 'Present' } },
    ],
    draftGrades: [{ sectionId: 'SEC', grades: { student: 'F' } }],
    publishedGrades: [{ sectionId: 'SEC', semester: 'Autumn', grades: { student: 'A' } }],
    gradePoints: { A: 4 },
  };
  const [attendance] = studentAttendance(data, 'student');
  assert.equal(attendancePercent(attendance.present, attendance.sessions.length), '50.0%');
  assert.equal(attendancePercent(0, 0), 'No marks');
  assert.equal(attendance.late, 1);
  assert.equal(publishedGrades(data, 'student')[0].points, 4);
  assert.deepEqual(publishedGrades(data, 'other'), []);
  assert.equal(upcomingClasses([section], new Date('2026-12-14T04:00:00Z'))[0].section, section);
});

test('timetable sorts each day, keeps missing meeting times separate, and uses the campus day', () => {
  const morning = { id: 'early', code: 'QA101', active: true, meetings: [{ day: 'mon', start: 540, end: 540 }] };
  const afternoon = { id: 'late', code: 'QA102', active: true, meetings: [{ day: 'mon', start: 780, end: 840 }] };
  const unknown = { id: 'tba', code: 'QA103', active: true, meetings: [] };
  const archived = { ...morning, id: 'archived', active: false };
  const sections = [afternoon, unknown, archived, morning];
  const { days, unscheduled } = weeklyTimetable(sections);
  assert.deepEqual(days.find(day => day.id === 'mon').meetings.map(item => item.section.id), ['early', 'late']);
  assert.deepEqual(unscheduled, [unknown]);
  assert.equal(campusWeekday(new Date('2026-12-13T19:00:00Z')), 'mon');
  assert.deepEqual(upcomingClasses(sections, new Date('2026-12-14T05:00:00Z')).map(item => item.section.id), ['late', 'early']);
  assert.equal(formatMeetingTime(afternoon.meetings[0]), '1:00 PM – 2:00 PM');
  assert.equal(formatMeetingTime(morning.meetings[0]), '9:00 AM');
});

test('tuition totals follow invoice status and include only verified payments', () => {
  const data = { capabilities: { invoices: true },
    studentInvoices: [{ status: 'Paid', amount: 500 }, { status: 'Pending', amount: 300 }],
    studentPayments: [{ status: 'Pending', amount: 200 }, { status: 'Rejected', amount: 100 }, { status: 'Verified', amount: 400 }],
  };
  assert.deepEqual(tuitionSummary(data), { payable: 800, paid: 400, outstanding: 300 });
  assert.deepEqual(tuitionSummary({ ...data, capabilities: { invoices: false } }), { payable: null, paid: 400, outstanding: null });
});

test('home records scope marks and current GPA to the signed-in student', () => {
  const { homeRecords } = require('../../src/services/academics.js');
  const data = {
    students: [{ id: 'A' }, { id: 'B' }],
    sections: [{ id: 1, active: true, semester: 'Spring' }],
    enrollments: [{ studentId: 'A', sectionId: 1 }],
    attendance: [{ sectionId: 1, date: '2026-01-01', marks: { A: 'Late', B: 'Present' } }],
    academicSummaries: [{ studentId: 'A', semesters: [{ semester: 'Spring', gpa: 3 }] }],
  };
  assert.equal(homeRecords(data, 'A').termGpa, 3);
  assert.equal(homeRecords(data, 'A').attendance[0].late, 1);
  assert.deepEqual(homeRecords(data, 'B').attendance, []);
  assert.equal(homeRecords(data, 'B').termGpa, null);
});
