import { test } from "vitest";
import assert from 'node:assert/strict';
import { emptyRecords, saveAttendance, saveGrades, studentAttendance, studentGrades, sections } from '../src/services/faculty.js';
const id = sections[0].id;
const all = value => Object.fromEntries(sections[0].students.map(s => [s.id,value]));
test('attendance edits update totals without duplicate sessions and retain history', () => {
 let state = saveAttendance(emptyRecords(),id,'2026-01-01',all('Present'));
 state = saveAttendance(state,id,'2026-01-01',{ ...all('Present'), '2026001':'Absent' });
 assert.equal(studentAttendance(state)[0].total,1);
 assert.equal(studentAttendance(state)[0].present,0);
 assert.equal(state.history.length,2);
 assert.match(state.history[0].changes[0],/Present → Absent/);
});
test('reject incomplete, invalid date and unassigned attendance', () => {
 for (const [section,date,marks,actor] of [[id,'2026-01-01',{}],[id,'2026-02-30',all('Present')],[id,'2099-01-01',all('Present')],[id,'2026-01-01',all('Present'),'OTHER']]) assert.throws(() => saveAttendance(emptyRecords(),section,date,marks,actor));
});
test('drafts remain private and do not overwrite published grades', () => {
 let state = saveGrades(emptyRecords(),id,all('A'));
 assert.equal(studentGrades(state).length,0);
 state = saveGrades(state,id,all('A'),true);
 state = saveGrades(state,id,all('B'));
 assert.equal(studentGrades(state)[0].grade,'A');
 state = saveGrades(state,id,all('B'),true);
 assert.equal(studentGrades(state)[0].grade,'B');
});
test('reject invalid, partial, unknown-student and unassigned publication', () => {
 assert.throws(() => saveGrades(emptyRecords(),id,all('Z'),true));
 assert.throws(() => saveGrades(emptyRecords(),id,{},true));
 assert.throws(() => saveGrades(emptyRecords(),id,{ ...all('A'), unknown:'A' },true));
 assert.throws(() => saveGrades(emptyRecords(),id,all('A'),true,'OTHER'));
});
