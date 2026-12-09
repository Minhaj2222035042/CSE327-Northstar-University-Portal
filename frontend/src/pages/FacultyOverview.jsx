import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

import {
  getFacultyProfile,
  getAssignedSections,
} from "../services/portalSelectors.js";

const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export default function FacultyOverview({ page, facultyId }) {
  const { data } = usePortal();

  const faculty = getFacultyProfile(data, facultyId);
  const sections = getAssignedSections(data, facultyId);

  const [sectionId, setSectionId] = useState("");
  const [query, setQuery] = useState("");

  const selected =
    sections.find(s => s.id === sectionId) || sections[0];

  const roster = (selected?.students || []).filter(s =>
    `${s.id} ${s.name}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const totalEnrollments = sections.reduce(
    (sum, s) => sum + s.students.length, 0
  );

  const recordedSessions = data.attendance.filter(a =>
    sections.some(s => s.id === a.sectionId)
  ).length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">
          FACULTY WORKSPACE
        </p>

        <h2 className="mt-2 text-3xl font-bold">
          {page === "Dashboard"
            ? `Welcome, ${faculty?.name || "Faculty"}`
            : page}
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          Faculty ID: {facultyId}
        </p>
        {(faculty?.department || faculty?.designation) && (
          <p className="mt-2 text-sm text-slate-300">{[faculty.department, faculty.designation].filter(Boolean).join(" · ")}</p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Assigned Sections", sections.length],
          ["Total Enrollments", totalEnrollments],
          ["Recorded Sessions", recordedSessions],
        ].map(([label, value]) => (
          <div key={label} className={panel}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-bold">{value}</p>
          </div>
        ))}
      </section>

      {!sections.length ? (
        <div className={panel}>
          No active sections assigned to this faculty.
        </div>
      ) : page === "Student Roster" ? (
        <section className={panel}>
          <h3 className="text-lg font-bold">Student Roster</h3>

          <div className="my-5 grid gap-4 sm:grid-cols-2">
            <select
              aria-label="Assigned section"
              value={selected.id}
              onChange={e => setSectionId(e.target.value)}
              className="rounded-xl border p-3"
            >
              {sections.map(s => (
                <option key={s.id} value={s.id}>
                  {s.code} - Section {s.section}
                </option>
              ))}
            </select>

            <input
              aria-label="Search students"
              placeholder="Search student name or ID"
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="rounded-xl border p-3"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-4">Student ID</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {roster.map(student => (
                  <tr key={student.id} className="border-b">
                    <td className="p-4">{student.id}</td>
                    <td className="p-4">{student.name}</td>
                    <td className="p-4 text-green-700">
                      Enrolled
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!roster.length && (
            <p className="p-4 text-slate-500">
              No matching students.
            </p>
          )}
        </section>
      ) : (
        <section className="grid gap-5 md:grid-cols-2">
          {sections.map(section => (
            <article key={section.id} className={panel}>
              <p className="font-bold text-cyan-700">
                {section.code} - Section {section.section}
              </p>

              <h3 className="mt-2 text-xl font-bold">
                {section.title}
              </h3>

              <p className="mt-3 text-sm text-slate-500">
                {section.schedule || "Schedule TBA"}
              </p>

              <p className="mt-2 text-sm">
                Room: {section.room || "TBA"}
              </p>

              <p className="mt-2 text-sm">
                Enrolled: {section.students.length}
                {" / "}
                {section.capacity}
              </p>

              <p className="mt-3 text-sm text-cyan-700">
                {data.publishedGrades.some(
                  g => g.sectionId === section.id
                )
                  ? "Grades Published"
                  : "Grades Not Published"}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
