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
  const terms = progress.terms.filter(
    t => semesterOrder(t.semester) !== null &&
    (numeric(t.gpa) !== null || numeric(t.cgpa) !== null)
  );

  const width = Math.max(520, terms.length * 110);
  const height = 280;
  const x = i => terms.length === 1
    ? width / 2
    : 55 + i * (width - 110) / (terms.length - 1);
  const y = v => 225 - Number(v) * 48;

  const series = [
    ["gpa", "GPA", "#334155"],
    ["cgpa", "CGPA", "#0284c7"],
  ];

  return (
    <section className={panel}>
      <h3 className="text-lg font-bold text-slate-900">
        GPA &amp; CGPA Trend
      </h3>
      <p className="text-sm text-slate-500">
        Semester-wise academic progress
      </p>

      {!terms.length ? (
        <p className="my-12 text-center text-sm text-slate-500">
          No published semester results available.
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full"
            style={{ minWidth: width }}
            role="img"
            aria-label={terms.map(t =>
              `${t.semester}: GPA ${formatGpa(t.gpa)}, CGPA ${formatGpa(t.cgpa)}`
            ).join("; ")}
          >
            {[0, 1, 2, 3, 4].map(v => (
              <g key={v}>
                <line
                  x1="40" x2={width - 25}
                  y1={y(v)} y2={y(v)}
                  stroke="#e2e8f0"
                />
                <text x="25" y={y(v) + 4}
                  fontSize="11" fill="#64748b">
                  {v}
                </text>
              </g>
            ))}

            {series.map(([key, label, color]) => (
              <g key={key}>
                {terms.slice(1).map((t, i) =>
                  numeric(t[key]) !== null &&
                  numeric(terms[i][key]) !== null ? (
                    <line
                      key={i}
                      x1={x(i)}
                      y1={y(terms[i][key])}
                      x2={x(i + 1)}
                      y2={y(t[key])}
                      stroke={color}
                      strokeWidth="2.5"
                    />
                  ) : null
                )}

                {terms.map((t, i) =>
                  numeric(t[key]) !== null ? (
                    <g key={t.semester}>
                      <circle cx={x(i)} cy={y(t[key])}
                        r="4.5" fill={color}>
                        <title>{label}: {formatGpa(t[key])}</title>
                      </circle>
                      <text
                        x={x(i)}
                        y={y(t[key]) + (key === "gpa" ? -12 : 18)}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="bold"
                        fill={color}
                      >
                        {formatGpa(t[key])}
                      </text>
                    </g>
                  ) : null
                )}
              </g>
            ))}

            {terms.map((t, i) => (
              <text key={t.semester}
                x={x(i)} y="255"
                textAnchor="middle"
                fontSize="11" fill="#64748b">
                {t.semester}
              </text>
            ))}
          </svg>
        </div>
      )}

      <div className="mt-4 flex justify-center gap-6 text-sm">
        <span className="font-semibold text-sky-600">● CGPA</span>
        <span className="font-semibold text-slate-700">● GPA</span>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Based on published grades. Historical CGPA is
        credit-weighted when official values are unavailable.
      </p>

      {progress.unknownTermResults && (
        <p className="mt-2 text-xs text-amber-800">
          Results without an identified semester are excluded
          from the chronological graph.
        </p>
      )}
    </section>
  );
}

export function AttendanceChart({ attendance }) {
  const records = attendance.records ?? [];

  const rows = records.map(record => {
    const present = Number(record.present) || 0;
    const late = Number(record.late) || 0;
    const total = Number(record.total) || 0;
    const absent = Math.max(0, total - present - late);

    return {
      id: record.id,
      label: `${record.code ?? record.id} (${record.section ?? "-"})`,
      present, late, absent, total,
    };
  });

  const max = Math.max(1, ...rows.map(row => row.total));

  return (
    <section className={panel}>
      <h3 className="text-lg font-bold text-slate-900">
        Attendance Overview
      </h3>
      <p className="text-sm text-slate-500">
        Course-wise attendance summary
      </p>

      {!rows.some(row => row.total > 0) ? (
        <p className="my-12 text-center text-sm text-slate-500">
          No attendance recorded.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto"
  role="img"
  aria-label={`Present ${attendance.present}, late ${attendance.late}, absent ${attendance.absent}`}>
  <p className="mb-4 text-center text-xl font-bold text-slate-900">
    {attendance.percent == null ? "N/A" : `${attendance.percent.toFixed(1)}%`}
  </p>
          <div className="flex items-end gap-5"
            style={{ minWidth: Math.max(300, rows.length * 85) }}>
            {rows.map(row => (
              <div key={row.id} className="min-w-16 flex-1 text-center">
                <div className="flex h-52 flex-col justify-end">
                  <div className="mx-auto flex w-12 flex-col overflow-hidden rounded-t"
                    style={{ height: `${row.total / max * 100}%` }}>
                    {[
                      ["Absent", row.absent, "bg-slate-700"],
                      ["Late", row.late, "bg-amber-500"],
                      ["Present", row.present, "bg-emerald-600"],
                    ].map(([label, value, color]) =>
                      value > 0 ? (
                        <div key={label}
                          title={`${label}: ${value}`}
                          className={`${color} flex items-center justify-center text-xs font-bold text-white`}
                          style={{ flex: value }}>
                          {value}
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
                <p className="border-t pt-3 text-xs font-semibold text-slate-700">
                  {row.label}
                </p>
                <p className="text-xs text-slate-500">
                  {row.total} classes
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm">
        <span className="text-emerald-700">
          ● Present: {attendance.present}
        </span>
        <span className="text-slate-700">
          ● Absent: {attendance.absent}
        </span>
        <span className="text-amber-700">
          ● Late: {attendance.late}
        </span>
      </div>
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
