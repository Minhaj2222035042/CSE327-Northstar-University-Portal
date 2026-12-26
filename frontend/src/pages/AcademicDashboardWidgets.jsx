import { useState } from "react";
import { formatGpa, numeric, semesterOrder, weeklyRoutine } from "../services/academicProgress.js";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export function ProfileAvatar({ profile, fallback }) {
  const source = typeof profile?.profilePicture === "string" ? profile.profilePicture.trim() : "";
  const [failedSource, setFailedSource] = useState("");
  const initials = (profile?.name || fallback || "?").trim().split(/\s+/).slice(0, 2)
    .map(word => word[0]).join("").toUpperCase();
  return (
    <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-cyan-300 bg-cyan-900 text-2xl font-bold text-white">
      {source && failedSource !== source
        ? <img src={source} alt={profile?.name || fallback} referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setFailedSource(source)} />
        : <span aria-label={profile?.name || fallback}>{initials}</span>}
    </div>
  );
}

export function GpaChart({ progress }) {
  const terms = progress.terms.filter(term => semesterOrder(term.semester) !== null && (term.gpa !== null || term.cgpa !== null));
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">GPA &amp; CGPA Trend</h3>
          <p className="mt-1 text-sm text-slate-500">Published results by semester · 4.00 scale</p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-slate-600">
          <span className="flex items-center gap-2"><i className="h-3 w-3 rounded bg-cyan-600" /> GPA</span>
          <span className="flex items-center gap-2"><i className="h-3 w-3 rounded bg-indigo-600" /> CGPA</span>
        </div>
      </div>
      {!terms.length ? (
        <p className="my-10 text-center text-sm text-slate-500">No dated, published semester results are available for the graph.</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <div className="flex gap-2" style={{ minWidth: Math.max(300, terms.length * 96 + 45) }} role="img" aria-label={terms.map(term => `${term.semester}: GPA ${formatGpa(term.gpa)}, CGPA ${formatGpa(term.cgpa)}`).join("; ")}>
            <div className="relative h-44 w-7 shrink-0 text-xs text-slate-500" aria-hidden="true">
              {[4, 3, 2, 1, 0].map(value => <span key={value} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - value * 25}%` }}>{value}</span>)}
            </div>
            <div className="relative flex min-w-0 flex-1 gap-4" aria-hidden="true">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-44">
                {[0, 25, 50, 75, 100].map(percent => <div key={percent} className="absolute w-full border-t border-slate-200" style={{ top: `${percent}%` }} />)}
              </div>
              {terms.map(term => (
                <div key={term.semester} className="relative min-w-[76px] flex-1 text-center">
                  <div className="mx-auto flex h-44 max-w-[100px] items-end justify-center gap-2">
                    {[[term.gpa, "bg-cyan-600"], [term.cgpa, "bg-indigo-600"]].map(([value, color]) => (
                      <div key={color} className="flex h-full w-1/2 flex-col justify-end">
                        {numeric(value) !== null && (
                          <div className={`relative w-full rounded-t-md ${color}`} style={{ height: `${Math.max(0, Math.min(4, value)) * 25}%`, minHeight: value === 0 ? "2px" : undefined }} />
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs font-semibold text-slate-700">{term.semester}</p>
                  <p className="mt-1 whitespace-nowrap text-xs text-cyan-700">{formatGpa(term.gpa)} / <span className="text-indigo-700">{formatGpa(term.cgpa)}</span></p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-slate-500">Historical CGPA uses cumulative credit-weighted published grades when no official historical CGPA is supplied. The headline CGPA uses the server summary when available.</p>
      {progress.unknownTermResults && <p className="mt-2 text-xs text-amber-800">Results with an unidentified term are excluded from the chronological graph, but may contribute to the overall CGPA.</p>}
    </section>
  );
}

export function AttendanceChart({ attendance }) {
  const { total, present, absent, late, percent } = attendance;
  const p = total ? present / total * 100 : 0;
  const l = total ? late / total * 100 : 0;
  const background = total
    ? `conic-gradient(#059669 0% ${p}%, #f59e0b ${p}% ${p + l}%, #e11d48 ${p + l}% 100%)`
    : "#e2e8f0";
  return (
    <section className={panel}>
      <h3 className="text-lg font-bold text-slate-900">Attendance Overview</h3>
      <p className="mt-1 text-sm text-slate-500">{total ? `${total} recorded sessions` : "No attendance recorded"}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-6">
        <div className="grid h-36 w-36 place-items-center rounded-full" style={{ background }}
          role="img" aria-label={`Present ${present}, late ${late}, absent ${absent}`}>
          <div className="grid h-28 w-28 place-content-center rounded-full bg-white text-center">
            <strong className="text-2xl text-slate-900">{percent === null ? "—" : `${percent.toFixed(1)}%`}</strong>
            <span className="text-xs text-slate-500">Attended</span>
          </div>
        </div>
        <div className="min-w-[120px] flex-1 space-y-3 text-sm">
          {[
            ["Present", present, "bg-emerald-600"],
            ["Late", late, "bg-amber-500"],
            ["Absent", absent, "bg-rose-600"],
          ].map(([label, value, color]) => (
            <div key={label} className="flex items-center gap-2">
              <span className={`h-3 w-3 rounded-full ${color}`} />
              <span className="text-slate-600">{label}</span>
              <strong className="ml-auto text-slate-900">{value}</strong>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">Late is recorded separately from present.</p>
    </section>
  );
}

function timeLabel(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function WeeklyRoutine({ sections, semester }) {
  const { scheduled, unscheduled } = weeklyRoutine(sections);
  const names = { sun: "Sunday", mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday" };
  return (
    <section className={panel}>
      <h3 className="text-lg font-bold text-slate-900">Weekly Class Routine</h3>
      <p className="mt-1 text-sm text-slate-500">{semester} · Assigned sections</p>
      {!sections.length ? <p className="mt-4 text-sm text-slate-500">No routine available for this semester.</p> : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>{["Day", "Time", "Course / Section", "Room"].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr>
            </thead>
            <tbody>
              {scheduled.map(({ section, day, start, end }, index) => (
                <tr key={`${section.id}:${day}:${start}:${index}`} className="border-b border-slate-100">
                  <td className="px-4 py-3">{names[day]}</td>
                  <td className="px-4 py-3">{timeLabel(start)}{end === null ? "" : ` – ${timeLabel(end)}`}</td>
                  <td className="px-4 py-3"><strong>{section.code} · Section {section.section}</strong><p className="text-xs text-slate-500">{section.title}</p></td>
                  <td className="px-4 py-3">{section.room || "TBA"}</td>
                </tr>
              ))}
              {unscheduled.map(section => (
                <tr key={section.id} className="border-b border-slate-100">
                  <td className="px-4 py-3">See schedule</td>
                  <td className="px-4 py-3">{section.schedule || "TBA"}</td>
                  <td className="px-4 py-3"><strong>{section.code} · Section {section.section}</strong><p className="text-xs text-slate-500">{section.title}</p></td>
                  <td className="px-4 py-3">{section.room || "TBA"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
