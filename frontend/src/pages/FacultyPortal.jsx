import { useState } from 'react';
import FacultyPaymentHistory from './FacultyPaymentHistory';
import { faculty, sections, gradePoints, localDate, saveAttendance, saveGrades } from '../services/faculty';
const panel = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const button = 'rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-40';
const field = 'rounded-lg border border-slate-300 bg-white p-2 text-sm';

export default function FacultyPortal({ page, records, commit }) {
  const [selected, setSelected] = useState(sections[0].id);
  const [date, setDate] = useState(localDate());
  const section = sections.find(s => s.id === selected);
  if (page === 'Payment History') return <FacultyPaymentHistory />;
  return <div className="space-y-6">
    <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
      <p className="text-sm text-cyan-300">FACULTY WORKSPACE · FALL 2026</p>
      <h2 className="mt-2 text-3xl font-bold">{page === 'Dashboard' ? `Welcome, ${faculty.name}` : page}</h2>
      <p className="mt-3 text-sm text-slate-300">Manage your assigned sections and academic records.</p>
    </section>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Demo workspace · fictional rosters. Changes stay in this browser. Role switching is for preview; secure sign-in and server permissions require backend integration.</p>
    {page === 'Dashboard' || page === 'Assigned Sections' ? <>
      <div className="grid gap-4 sm:grid-cols-3">{[['Assigned sections', sections.length], ['Total enrollments', sections.reduce((n,s) => n+s.students.length,0)], ['Recorded sessions', Object.keys(records.sessions).length]].map(([label,value]) => <div key={label} className={panel}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div>)}</div>
      <div className="grid gap-5 md:grid-cols-2">{sections.map(s => <article key={s.id} className={panel}><p className="font-bold text-cyan-700">{s.code} · Section {s.section}</p><h3 className="mt-2 text-xl font-bold">{s.title}</h3><p className="mt-4 text-sm text-slate-500">{s.schedule} · {s.room}</p><p className="mt-2 text-sm">{s.students.length} enrolled · {s.credits} credits</p><p className="mt-4 text-sm text-cyan-800">{records.grades[s.id]?.publishedAt ? 'Grades published' : 'Grades not published'}</p></article>)}</div>
      <p className="text-sm text-slate-600">Use Student Roster, Record Attendance, or Grade Entry from the sidebar to work with a section.</p>
    </> : <>
      <div className={`${panel} flex flex-wrap items-end gap-4`}><label className="grid gap-2 text-sm font-medium">Assigned section<select className={field} value={selected} onChange={e => setSelected(e.target.value)}>{sections.map(s => <option key={s.id} value={s.id}>{s.code} · Section {s.section}</option>)}</select></label>{page === 'Record Attendance' && <label className="grid gap-2 text-sm font-medium">Session date<input className={field} type="date" max={localDate()} value={date} onChange={e => setDate(e.target.value)} /></label>}</div>
      <SectionEditor key={`${page}:${selected}:${date}`} page={page} section={section} date={date} records={records} commit={commit} />
    </>}
  </div>;
}
function SectionEditor({ page, section, date, records, commit }) {
  const [query, setQuery] = useState('');
  const [marks, setMarks] = useState(records.sessions[`${section.id}:${date}`]?.marks || {});
  const [grades, setGrades] = useState(records.grades[section.id]?.draft || {});
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const roster = section.students.filter(s => `${s.id} ${s.name}`.toLowerCase().includes(query.toLowerCase()));
  function save(kind, publish = false) {
    try {
      const next = kind === 'attendance' ? saveAttendance(records, section.id, date, marks) : saveGrades(records, section.id, grades, publish);
      commit(next);
      setError(false); setMessage(publish ? 'Grades published. Switch to Student → Grade Sheet to see the result.' : 'Saved in this browser.'); setConfirmPublish(false);
    } catch (e) { setError(true); setMessage(e.message); setConfirmPublish(false); }
  }
  const attendance = page === 'Record Attendance';
  const grading = page === 'Grade Entry';
  return <>
    {message && <p role={error ? 'alert' : 'status'} className={`rounded-xl p-4 text-sm ${error ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>{message}</p>}
    {page === 'Change History' ? <section className={panel}><h3 className="text-lg font-bold">Section change history</h3><p className="my-2 text-sm text-slate-500">Local demo history; not a tamper-proof server audit log.</p>{records.history.filter(h => h.section === section.id).length === 0 && <p className="py-6 text-slate-500">No saved changes for this section yet.</p>}{records.history.filter(h => h.section === section.id).map(h => <article key={h.id} className="border-t border-slate-100 py-4"><h4 className="font-semibold">{h.kind}</h4><p className="my-2 text-xs text-slate-500">{h.author} · {new Date(h.at).toLocaleString()}</p><ul className="list-inside list-disc text-sm">{h.changes.map((c,i) => <li key={i}>{c}</li>)}</ul></article>)}</section> : <section className={panel}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><h3 className="text-lg font-bold">{section.title}</h3><p className="text-sm text-slate-500">{section.students.length} enrolled students</p></div><label className="grid gap-1 text-sm">Search roster<input className={field} placeholder="Name or student ID" value={query} onChange={e => setQuery(e.target.value)} /></label></div>
      {attendance && <div className="mb-4 flex flex-wrap items-center gap-4"><button className={button} onClick={() => { setMarks(Object.fromEntries(section.students.map(s => [s.id, 'Present']))); setMessage(''); }}>Mark all present</button><span className="text-sm text-slate-500">{section.students.filter(s => marks[s.id]).length} / {section.students.length} marked · Save applies to the full roster.</span></div>}
      {grading && <p className="mb-4 text-sm text-slate-500">Draft grades are private to this demo workspace. Publishing requires all students to have a grade. Later drafts do not replace the last published result until published again. Demo grading scale must be confirmed with the university.</p>}
      <div className="overflow-x-auto"><table className="w-full min-w-[440px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Student ID</th><th className="p-3">Student</th>{attendance && <th className="p-3">Attendance</th>}{grading && <><th className="p-3">Draft grade</th><th className="p-3">Published</th></>}</tr></thead><tbody>{roster.map(s => <tr key={s.id} className="border-t border-slate-100"><td className="p-3 font-medium">{s.id}</td><td className="p-3">{s.name}</td>{attendance && <td className="p-3"><select aria-label={`Attendance for ${s.id}`} className={field} value={marks[s.id] || ''} onChange={e => { setMarks({ ...marks, [s.id]: e.target.value }); setMessage(''); }}><option value="">Unmarked</option><option>Present</option><option>Absent</option></select></td>}{grading && <><td className="p-3"><select aria-label={`Grade for ${s.id}`} className={field} value={grades[s.id] || ''} onChange={e => { setGrades({ ...grades, [s.id]: e.target.value }); setMessage(''); setConfirmPublish(false); }}><option value="">Ungraded</option>{Object.keys(gradePoints).map(g => <option key={g}>{g}</option>)}</select></td><td className="p-3">{records.grades[section.id]?.published?.[s.id] || '—'}</td></>}</tr>)}</tbody></table></div>
      {!roster.length && <p className="p-5 text-slate-500">No matching students.</p>}
      <div className="mt-5 flex flex-wrap gap-3">{attendance && <button className={button} onClick={() => save('attendance')}>Save attendance</button>}{grading && <><button className={button} onClick={() => save('grades')}>Save draft</button><button className={button} onClick={() => setConfirmPublish(true)}>Publish grades</button></>}</div>
      {confirmPublish && <div className="mt-4 rounded-xl bg-amber-50 p-4"><p className="mb-3 text-sm">Publish grades for all {section.students.length} students in {section.code}, section {section.section}? This updates their demo academic records.</p><div className="flex gap-3"><button className={button} onClick={() => save('grades', true)}>Confirm publication</button><button className={field} onClick={() => setConfirmPublish(false)}>Cancel</button></div></div>}
      {(attendance || grading) && <p className="mt-4 text-xs text-slate-500">Save before changing section, date, page, or role. Unsaved edits are discarded.</p>}
    </section>}
  </>;
}
