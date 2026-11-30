export const faculty = { id: 'F001', name: 'Demo Faculty' };
export const studentId = '2026001';
export const gradePoints = { A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, F: 0 };
const students = [{ id: studentId, name: 'Demo Student' }, { id: '2026002', name: 'Student Two' }, { id: '2026003', name: 'Student Three' }, { id: '2026004', name: 'Student Four' }];
export const sections = [
 { id: 'CSE327-1', code: 'CSE327', title: 'Software Engineering', section: '1', facultyId: 'F001', credits: 3, schedule: 'Sun / Tue · 10:00–11:30', room: 'NAC 401', students },
 { id: 'CSE331-2', code: 'CSE331', title: 'Computer Organization and Architecture', section: '2', facultyId: 'F001', credits: 3, schedule: 'Mon / Wed · 13:00–14:30', room: 'SAC 302', students: students.slice(0,3) },
];
export const emptyRecords = () => ({ sessions: {}, grades: {}, history: [] });
export function assignedSection(id, actor = faculty.id) {
 const section = sections.find(s => s.id === id && s.facultyId === actor);
 if (!section) throw new Error('This section is not assigned to the faculty.');
 return section;
}
export function localDate() {
 const d = new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function log(state, section, kind, changes) {
 return [{ id: globalThis.crypto.randomUUID(), at: new Date().toISOString(), author: faculty.name, section, kind, changes }, ...state.history];
}
export function saveAttendance(state, sectionId, date, marks, actor = faculty.id) {
 const section = assignedSection(sectionId, actor);
 const parsed = new Date(`${date}T12:00:00Z`);
 if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date || date > localDate()) throw new Error('Choose a valid date that is not in the future.');
 if (Object.keys(marks).length !== section.students.length || section.students.some(s => !['Present','Absent'].includes(marks[s.id]))) throw new Error('Mark every enrolled student Present or Absent.');
 const key = `${sectionId}:${date}`;
 const previous = state.sessions[key]?.marks || {};
 const changes = section.students.filter(s => previous[s.id] !== marks[s.id]).map(s => `${s.id}: ${previous[s.id] || 'Unmarked'} → ${marks[s.id]}`);
 if (!changes.length) return state;
 return { ...state, sessions: { ...state.sessions, [key]: { sectionId, date, marks: { ...marks } } }, history: log(state, sectionId, `Attendance · ${date}`, changes) };
}
export function saveGrades(state, sectionId, values, publish = false, actor = faculty.id) {
 const section = assignedSection(sectionId, actor);
 if (Object.keys(values).some(id => !section.students.some(s => s.id === id))) throw new Error('Unknown student in grade submission.');
 if (Object.values(values).some(v => v !== '' && !Object.hasOwn(gradePoints,v))) throw new Error('Select only a permitted grade.');
 if (publish && section.students.some(s => !Object.hasOwn(gradePoints,values[s.id]))) throw new Error('Assign a grade to every student before publishing.');
 const previous = state.grades[sectionId] || {};
 const changes = section.students.filter(s => (previous.draft?.[s.id] || '') !== (values[s.id] || '')).map(s => `${s.id}: ${previous.draft?.[s.id] || 'Ungraded'} → ${values[s.id] || 'Ungraded'}`);
 if (publish) changes.push('Published complete roster to student records.');
 if (!changes.length) return state;
 return { ...state, grades: { ...state.grades, [sectionId]: { ...previous, draft: { ...values }, ...(publish ? { published: { ...values }, publishedAt: new Date().toISOString() } : {}) } }, history: log(state,sectionId,publish ? 'Grades published' : 'Grade draft saved',changes) };
}
export function studentAttendance(state) {
 return sections.filter(s => s.students.some(p => p.id === studentId)).map(s => {
 const sessions = Object.values(state.sessions).filter(r => r.sectionId === s.id);
 return { ...s, total: sessions.length, present: sessions.filter(r => r.marks[studentId] === 'Present').length };
 });
}
export function studentGrades(state) {
 return sections.filter(s => Object.hasOwn(gradePoints,state.grades[s.id]?.published?.[studentId])).map(s => ({ ...s, grade: state.grades[s.id].published[studentId], point: gradePoints[state.grades[s.id].published[studentId]], semester: 'Fall 2026' }));
}
