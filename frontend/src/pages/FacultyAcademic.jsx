import { confirmAction } from "../components/common/confirmAction";
import { useState } from "react";
import { usePortal } from "../context/usePortal.js";
import { getAssignedSections } from "../services/portalSelectors.js";
import { gradePoints, localDate } from "../services/academicPolicy.js";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const field =
  "rounded-lg border border-slate-300 bg-white p-2 text-sm";

const button =
  "rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

export default function FacultyAcademic({ page, facultyId, initialSection }) {
  const { data } = usePortal();
  const term = data.currentTerm;
  const maxDate = term?.endDate < localDate() ? term.endDate : localDate();
  const sections = getAssignedSections(data, facultyId).filter(s => !term || !s.semester || s.semester === term.semester);

  const [sectionId, setSectionId] = useState(initialSection);
  const [date, setDate] = useState(maxDate);

  const section =
    sections.find(s => s.id === sectionId) || sections[0];
  const storedDates = data.attendance
    .filter(session => session.sectionId === section?.id && (!term || session.date >= term.startDate && session.date <= maxDate))
    .map(session => session.date)
    .sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          FACULTY ACADEMIC MANAGEMENT
        </p>
        <h2 className="mt-2 text-3xl font-bold">{page}</h2>
        <p className="mt-2 text-sm">Faculty ID: {facultyId}</p>
      </section>

      {!section ? (
        <div className={panel}>No assigned sections.</div>
      ) : (
        <>
          <section className={`${panel} flex flex-wrap gap-4`}>
            <label className="grid gap-2 text-sm">Semester
              <select className={field}><option>{term?.semester || "Current"}</option></select>
            </label>
            <label className="grid gap-2 text-sm">Course
              <select className={field} value={section.code}
                onChange={e => setSectionId(sections.find(s => s.code === e.target.value).id)}>
                {[...new Set(sections.map(s => s.code))].map(code => <option key={code}>{code}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm">
              Assigned Section
              <select
                className={field}
                value={section.id}
                onChange={e => setSectionId(e.target.value)}
              >
                {sections.filter(s => s.code === section.code).map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} - Section {s.section}
                  </option>
                ))}
              </select>
            </label>

            {page === "Attendance Management" && (
              <>
                <label className="grid gap-2 text-sm">
                  Session Date
                  <input
                    className={field}
                    type="date"
                    min={term?.startDate} max={maxDate}
                    value={date}
                    onChange={e => setDate(e.target.value)}
                  />
                </label>
                {storedDates.length > 0 && (
                  <label className="grid gap-2 text-sm">
                    Recorded Session
                    <select className={field} value={storedDates.includes(date) ? date : ""}
                      onChange={event => setDate(event.target.value)}>
                      <option value="" disabled>Select a date</option>
                      {storedDates.map(day => <option key={day}>{day}</option>)}
                    </select>
                  </label>
                )}
              </>
            )}
          </section>

          <AcademicEditor
            key={`${facultyId}:${section.id}:${page}:${date}`}
            page={page}
            facultyId={facultyId}
            section={section}
            date={date}
          />
        </>
      )}
    </div>
  );
}

function AcademicEditor({ page, facultyId, section, date }) {
  const { data, actor, commitChange, can } = usePortal();

  const attendance = page === "Attendance Management";
  const [planned, setPlanned] = useState(section.plannedClasses ?? "");

  const previousAttendance = data.attendance.find(
    a => a.sectionId === section.id && a.date === date
  );

  const previousDraft = data.draftGrades.find(
    g => g.sectionId === section.id
  );

  const published = data.publishedGrades.find(
    g => g.sectionId === section.id
  );

  const reasons = data.reopened?.find(g => g.sectionId === section.id)?.reasons || {};
  const submitted = data.submitted?.find(g => g.sectionId === section.id)?.dates || {};
  const finalized = id => Boolean(published?.grades[id] && !reasons[id]);
  const [editedMarks, setMarks] = useState(null);
  const [editedGrades, setGrades] = useState(null);
  const marks = editedMarks ?? previousAttendance?.marks ?? {};
  const saved = data.assessments?.find(g => g.sectionId === section.id)?.results || {};
  const policy = data.assessmentPolicy;
  const [custom, setCustom] = useState(null);
  const weights = custom ?? section.students.map(s => saved[s.id]).find(Boolean)?.weights ?? policy?.weights ?? [];
  const scores = editedGrades ?? Object.fromEntries(section.students.map(({id}) =>
    [id, saved[id]?.marks ?? weights.map(() => null)]));
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 100 && Number(n.toFixed(2)) === n;
  const sum = values => values.reduce((acc, n) => acc + Math.round(n * 100), 0) / 100;
  const weightOK = weights.every(valid) && sum(weights) === 100;
  const editable = section.students.filter(s => !finalized(s.id));
  const invalid = editable.some(({id}) => !scores[id] || scores[id].some((n,i) =>
    n !== null && (!valid(n) || n > weights[i])));
  const results = section.students.map(({id}) => {
    const row = scores[id];
    const complete = weightOK && row?.every((n,i) => (weights[i] === 0 && n === null) || (valid(n) && n <= weights[i]));
    const total = complete ? sum(row.filter(n => n !== null)) : null;
    const grade = finalized(id) ? published.grades[id] : (complete ? policy.thresholds.find(([min]) => total >= min)[1] : null);
    return {id, total, grade};
  });
  const preview = new Map(results.map(r => [r.id,r]));
  const unmarked = section.students.filter(s => !marks[s.id]).length;

  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  const locked = !attendance && !editable.length;
  const ready = editable.filter(s => preview.get(s.id)?.grade);
  const [excluded,setExcluded] = useState([]);
  const chosen = ready.filter(s => !excluded.includes(s.id));
  const invalidDate = !date || date > localDate() || (data.currentTerm &&
    (date < data.currentTerm.startDate || date > data.currentTerm.endDate));

  const roster = section.students.filter(s =>
    `${s.id} ${s.name}`.toLowerCase()
      .includes(query.toLowerCase())
  );

  function exportGrades() {
    if (!can("faculty.exportGrades")) return;
    const rows = [["Student ID", "Name", "Saved Draft", "Published"], ...section.students.map(s => [s.id, s.name, previousDraft?.grades?.[s.id] || "", published?.grades?.[s.id] || ""])];
    const csv = rows.map(row => row.map(v => {
      const text = String(v);
      const safe = /^[=+@\-\t\r\n]/.test(text) ? "'" + text : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    }).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a"); link.href = url; link.download = `${section.code}-${section.section}-grades.csv`;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function save(publish = false, submit = false) {
    if (pending) return;
    if (attendance && !confirmAction(`Save attendance for ${section.code} section ${section.section} on ${date}?`)) return;
    if (publish && !confirmAction(`Publish and lock ${chosen.length} selected grades for ${section.code} section ${section.section}?`)) return;
    setPending(true);
    try {
      const action = attendance
        ? "Attendance saved"
        : publish
          ? "Grades published"
          : submit ? "Grades submitted" : "Grade draft saved";

      const path = `/sections/${encodeURIComponent(section.id)}`;
      const targets = publish || submit ? chosen : editable.filter(({id})=>
        !previousDraft?.grades[id] || saved[id] || scores[id].some(value=>value!==null));
      if (!targets.length) throw Error("Enter marks before replacing an existing letter-only draft.");
      const selected = Object.fromEntries(targets.map(({id})=>[id,scores[id]]));
      await commitChange(
        `${path}/${attendance ? "attendance" : "grades"}`, "PUT",
        attendance ? { facultyId, date, marks } : { facultyId, weights, marks: selected, publish, submit }
      );
      if (attendance) setMarks(null);
      else {
        // Preserve unfinished work when only some rows are submitted or published.
        if (targets.length === editable.length) setGrades(null);
        setExcluded([]);
      }

      setError(false);
      setMessage(`${action} by ${actor.name}.${attendance ? "" : " Students: " + targets.length}`);
    } catch (e) {
      setError(true);
      setMessage(e.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={panel}>
      <h3 className="text-xl font-bold">{section.title}</h3>
      {attendance && !locked && <form className="my-3 flex flex-wrap items-center gap-3" onSubmit={async event => {
        event.preventDefault();
        try {
          await commitChange(`/sections/${encodeURIComponent(section.id)}/plan`, "PUT",
            { facultyId, planned: planned === "" ? null : Number(planned) });
          setError(false);
          setMessage("Class plan saved.");
        } catch (failure) {
          setError(true);
          setMessage(failure.message);
        }
      }}>
        <label>Planned classes <input className="w-32 rounded border p-2" type="number" min="0" max="65535"
          placeholder="Unknown" value={planned} onChange={event => setPlanned(event.target.value)} /></label>
        <button className="rounded bg-cyan-700 px-4 py-2 text-white" disabled={pending}>Save plan</button>
      </form>}

      <p className="mt-2 text-sm text-slate-500">
        Acting user: {actor.name} ({actor.role})
      </p>

      {locked && (
        <p className="my-4 rounded-lg bg-amber-50 p-3 text-amber-800">
          All grades for this section are published. An administrator can reopen a specific result under Academic Corrections.
        </p>
      )}

      {message && (
        <p role={error ? "alert" : "status"}
          className={`my-4 rounded-lg p-3 ${
            error ? "bg-red-50 text-red-800"
                  : "bg-green-50 text-green-800"
          }`}>
          {message}
        </p>
      )}

      {!attendance && !locked && <p className="mt-3 text-sm">
        {editable.length} editable &middot; {ready.length} complete &middot; {chosen.length} selected.
        Submit or publish checked rows only. Previously published results stay visible until corrected.
      </p>}
      <input className={field + " my-4 w-full max-w-sm"} aria-label="Search students"
        placeholder="Search by student ID or name" value={query} onChange={e => setQuery(e.target.value)} />
      {attendance ? <>
        {invalidDate && <p className="mb-3 text-red-700">Choose a date within the semester, no later than today.</p>}
        {!!unmarked && !locked && <p className="mb-3 text-slate-600">Mark every student before saving. Unmarked students stay unmarked.</p>}
        <div className="mb-4 flex flex-wrap gap-4 font-semibold" aria-live="polite">
          <span>Total Students {section.students.length}</span>
          {statuses.map(([status,color]) => <span key={status} className={color}>{status} {section.students.filter(s => marks[s.id] === status).length}</span>)}
          <span>Unmarked {unmarked}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={locked || pending} onClick={() =>
            setMarks(Object.fromEntries(section.students.map(s => [s.id,"Present"])))}>Mark All Present</button>
          <button className={button} disabled={locked || pending} onClick={() => setMarks({})}>Clear selections</button>
          <button className={button} disabled={locked || pending} onClick={() => setMarks(null)}>Restore saved</button>
        </div>
      </> : <>
        <fieldset disabled={locked || pending || Boolean(published && Object.keys(saved).length)} className="flex flex-wrap gap-3">
          <legend className="mb-2 font-semibold">Assessment weights (%) &middot; {sum(weights)} / 100</legend>
          {components.map((name,i) => <label className="grid gap-1 text-sm" key={name}>{name}
            <NumberField label={name + " weight"} value={weights[i]} max={100}
              change={n => setCustom(weights.with(i,n))} />
          </label>)}
        </fieldset>
        {!weightOK && <p className="text-red-700">Enter five weights totaling 100%.</p>}
        {invalid && <p className="text-red-700">Check marks against their maximums or reload if the roster changed.</p>}
        <p className="mt-2 text-sm">Enter points up to each weight. Blank weighted marks keep the result incomplete.</p>
        {previousDraft && !Object.keys(saved).length && !locked &&
          <p className="text-amber-800">Saving will replace the previous letter-only draft. Export it first to keep a copy.</p>}
      </>}
      <div className="my-4 overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-2 [&_th]:p-2">
          <thead className="bg-slate-100"><tr><th>#</th><th>Student ID</th><th>Student Name</th>
            {attendance ? <>{statuses.map(([name,color]) => <th key={name} className={color}>{name}</th>)}<th>Attendance %</th></> :
              <><th>Result status</th>{components.map((name,i) => <th key={name}>{name} / {weights[i]}</th>)}<th>Total Marks</th><th>Letter Grade</th><th>Grade Point</th></>}
          </tr></thead>
          <tbody>{roster.map(({id,name},index) => {
            const {total,grade} = preview.get(id);
            return <tr key={id} className="border-b border-slate-100">
              <td>{index+1}</td><td>{id}</td><td>{name}</td>
              {attendance ? <>
                {statuses.map(([status,color]) => <td key={status}>
                  <input className={"size-5 accent-current " + color} type="radio" name={id} aria-label={status + " for " + id}
                    checked={marks[id] === status} disabled={locked || pending}
                    onChange={() => setMarks({...marks,[id]:status})}/>
                </td>)}
                <td>{percentage(data,section.id,id)}</td>
              </> : <>
                <td>
                  {finalized(id) ? "Published" : <>
                    <input className="mr-2" type="checkbox" aria-label={"Select grade for "+id}
                      checked={Boolean(grade) && !excluded.includes(id)} disabled={pending || !grade}
                      onChange={e=>setExcluded(e.target.checked?excluded.filter(v=>v!==id):[...excluded,id])}/>
                    {reasons[id] ? "Reopened" : submitted[id] && !editedGrades && !custom ? "Submitted" : grade ? "Ready" : "Incomplete"}
                    {reasons[id] && <p className="max-w-52 whitespace-normal text-amber-800">{reasons[id]}</p>}
                  </>}
                </td>
                {components.map((component,i) => <td key={component}>
                  <NumberField label={component + " for " + id} value={scores[id]?.[i]} max={weights[i]}
                    disabled={finalized(id) || pending || !scores[id]} change={n => setGrades({...scores,[id]:scores[id].with(i,n)})}/>
                </td>)}
                <td>{total ?? "\u2014"}</td><td>{grade ?? "\u2014"}</td><td>{gradePoints[grade]?.toFixed(2) ?? "\u2014"}</td>
              </>}
            </tr>;
          })}</tbody>
        </table>
        {!roster.length && <p className="p-4">No matching students.</p>}
      </div>
      {!attendance && <Distribution results={results} locked={locked}/>}
      <div className="mt-5 flex flex-wrap gap-3">
        {!attendance && can("faculty.exportGrades") && <button className={button} onClick={exportGrades}>Export Grades</button>}
        <button className={button} onClick={() => save()}
          disabled={locked || pending || !section.students.length || (attendance ? !!unmarked || invalidDate : invalid || !weightOK)}>
          {pending ? "Saving..." : attendance ? (previousAttendance ? "Update Attendance" : "Save Attendance") : "Save Draft"}
        </button>
        {!attendance && <button className={button} disabled={pending || invalid || !chosen.length}
          onClick={()=>save(false,true)}>Submit Grades</button>}
        {!attendance && <button className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          disabled={locked || pending || invalid || !chosen.length}
          onClick={() => save(true)}>Publish Grades</button>}
      </div>
    </section>
  );
}

const statuses = [["Present","text-green-700"],["Absent","text-red-700"],["Late","text-orange-700"]];
const components = ["Quiz","Assignment","Attendance","Midterm","Final Exam"];

function NumberField({label,value,max,change,disabled}) {
  return <input type="number" aria-label={label} min="0" max={max} step="0.01" disabled={disabled}
    className={field + " w-20 invalid:border-red-600"} value={value ?? ""}
    onChange={e => change(e.target.value === "" ? null : e.target.valueAsNumber)}/>;
}

function percentage(data,sectionId,id) {
  const term = data.currentTerm;
  const sessions = data.attendance.filter(a => a.sectionId === sectionId && a.marks[id] &&
    (!term || a.date >= term.startDate && a.date <= term.endDate));
  return sessions.length ? (100 * sessions.filter(a => a.marks[id] !== "Absent").length / sessions.length).toFixed(1)+"%" : "\u2014";
}

function Distribution({results,locked}) {
  const graded = results.filter(r => r.grade);
  const totals = graded.map(r => r.total).filter(Number.isFinite);
  const failed = graded.filter(r => r.grade === "F").length;
  return <section className="rounded-xl bg-slate-50 p-4 text-sm">
    <h3 className="font-bold">{locked ? "Published results" : "Grade preview"} &middot; {graded.length} of {results.length} graded</h3>
    <div className="my-3 flex flex-wrap gap-4">
      {!!totals.length && <>
        <span>Class average {(totals.reduce((a,b) => a+b,0)/totals.length).toFixed(2)}</span>
        <span>Highest {Math.max(...totals)}</span><span>Lowest {Math.min(...totals)}</span>
      </>}
      {!!graded.length && <><span>Pass {(100-100*failed/graded.length).toFixed(1)}%</span>
        <span>Fail {(100*failed/graded.length).toFixed(1)}%</span></>}
    </div>
    <div aria-label="Grade distribution" className="grid gap-2 sm:grid-cols-2">
      {Object.keys(gradePoints).map(letter => {
        const count = graded.filter(r => r.grade === letter).length;
        return <div key={letter} className="flex items-center gap-2"><span className="w-6">{letter}</span>
          <div className="flex-1 rounded bg-slate-200"><div className="h-2 rounded bg-cyan-700"
            style={{width: 100*count/(graded.length || 1)+"%"}}/></div>{count}</div>;
      })}
    </div>
  </section>;
}
