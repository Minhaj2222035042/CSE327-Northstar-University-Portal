const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createClient } = require('../../src/api/client.js');
const { studentSession, validateCredentials } = require('../../src/auth/validation.js');
const { studentAttendance, attendancePercent, publishedGrades, nextClass } = require('../../src/utils/portal.js');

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
  assert.equal(nextClass([section], new Date('2026-12-14T04:00:00Z')), section);
});
