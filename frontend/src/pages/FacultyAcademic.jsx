import { useState } from "react";
import { usePortal } from "../context/usePortal.js";
import { getAssignedSections } from "../services/portalSelectors.js";
import { gradePoints, localDate } from "../services/academicPolicy.js";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const field =
  "rounded-lg border border-slate-300 bg-white p-2 text-sm";

const button =
  "rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

export default function FacultyAcademic({ page, facultyId }) {
  const { data } = usePortal();
  const sections = getAssignedSections(data, facultyId);

  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(localDate());

  const section =
    sections.find(s => s.id === sectionId) || sections[0];
  const storedDates = data.attendance
    .filter(session => session.sectionId === section?.id)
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
            <label className="grid gap-2 text-sm">
              Assigned Section
              <select
                className={field}
                value={section.id}
                onChange={e => setSectionId(e.target.value)}
              >
                {sections.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} - Section {s.section}
                  </option>
                ))}
              </select>
            </label>

            {page === "Record Attendance" && (
              <>
                <label className="grid gap-2 text-sm">
                  Session Date
                  <input
                    className={field}
                    type="date"
                    max={localDate()}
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

  const attendance = page === "Record Attendance";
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

  const [editedMarks, setMarks] = useState(null);
  const [editedGrades, setGrades] = useState(null);
  const marks = editedMarks ?? previousAttendance?.marks ?? {};
  const grades = editedGrades ?? previousDraft?.grades ?? {};

  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  const locked = Boolean(published);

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

  async function save(publish = false) {
    if (pending || (publish && !window.confirm("Publish and lock grades for this section?"))) return;
    setPending(true);
    try {
      const action = attendance
        ? "Attendance saved"
        : publish
          ? "Grades published"
          : "Grade draft saved";

      const path = `/sections/${encodeURIComponent(section.id)}`;
      await commitChange(
        `${path}/${attendance ? "attendance" : "grades"}`, "PUT",
        attendance ? { facultyId, date, marks } : { facultyId, grades, publish }
      );
      if (attendance) setMarks(null);
      else setGrades(null);

      setError(false);
      setMessage(`${action} by ${actor.name}.`);
    } catch (e) {
      setError(true);
      setMessage(e.message);
    } finally {
      setPending(false);
    }
  }

  if (page === "Change History") {
    const history = data.activityHistory.filter(h =>
      h.targetId === section.id || h.section === section.id
    );

    return (
      <section className={panel}>
        <h3 className="text-lg font-bold">Change History</h3>

        {!history.length && (
          <p className="mt-4 text-slate-500">
            No recorded changes.
          </p>
        )}

        {history.map(h => (
          <article key={h.id} className="border-b py-4">
            <p className="font-semibold">{h.action || h.kind}</p>
            <p className="text-sm text-slate-500">
              {h.actorName || h.author} - {h.actorRole || h.source}
            </p>
            <p className="text-xs text-slate-500">
              {new Date(h.timestamp || h.at).toLocaleString()}
            </p>
            {h.note && <p className="mt-2 text-sm">{h.note}</p>}
            <pre className="mt-2 overflow-auto rounded bg-slate-50 p-3 text-xs">
              {JSON.stringify(
                h.newValue || h.changes || {}, null, 2
              )}
            </pre>
          </article>
        ))}
      </section>
    );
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
          Published academic records are locked.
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

      <div className="my-5 flex flex-wrap gap-3">
        <input
          className={field}
          aria-label="Search students"
          placeholder="Search student"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        {attendance && (
          <button
            className={button}
            disabled={locked}
            onClick={() => setMarks(
              Object.fromEntries(
                section.students.map(s => [s.id, "Present"])
              )
            )}
          >
            Mark All Present
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Student ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">
                {attendance ? "Attendance" : "Draft Grade"}
              </th>
              {!attendance && <th className="p-3">Published</th>}
            </tr>
          </thead>

          <tbody>
            {roster.map(s => (
              <tr key={s.id} className="border-b">
                <td className="p-3">{s.id}</td>
                <td className="p-3">{s.name}</td>
                <td className="p-3">
                  {attendance ? (
                    <select
                      className={field}
                      aria-label={`Attendance for ${s.id}`}
                      disabled={locked}
                      value={marks[s.id] || ""}
                      onChange={e => setMarks({
                        ...marks, [s.id]: e.target.value
                      })}
                    >
                      <option value="">Unmarked</option>
                      <option>Present</option>
                      <option>Late</option>
                      <option>Absent</option>
                    </select>
                  ) : (
                    <select
                      className={field}
                      aria-label={`Grade for ${s.id}`}
                      disabled={locked}
                      value={grades[s.id] || ""}
                      onChange={e => setGrades({
                        ...grades, [s.id]: e.target.value
                      })}
                    >
                      <option value="">Ungraded</option>
                      {Object.keys(data.gradePoints ?? gradePoints).map(g => (
                        <option key={g}>{g}</option>
                      ))}
                    </select>
                  )}
                </td>

                {!attendance && (
                  <td className="p-3">
                    {published?.grades?.[s.id] || "-"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!roster.length && (
        <p className="p-4 text-slate-500">No matching students.</p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {!attendance && can("faculty.exportGrades") && <button className={button} onClick={exportGrades}>Export Saved Grades CSV</button>}
        <button
          className={button}
          disabled={pending || locked}
          onClick={() => save(false)}
        >
          {attendance ? "Save Attendance" : "Save Draft"}
        </button>

        {!attendance && (
          <button
            className={button}
            disabled={pending || locked}
            onClick={() => save(true)}
          >
            Publish Grades
          </button>
        )}
      </div>
    </section>
  );
}
