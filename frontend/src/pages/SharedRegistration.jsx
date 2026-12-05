import { useState } from "react";
import { usePortal } from "../context/usePortal.js";

import {
  registerCourse,
  dropCourse,
} from "../services/registrationService.js";

export default function SharedRegistration({ studentId }) {
  const { data, actor, commitChange } = usePortal();

  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const student = data.students.find(s => s.id === studentId);

  const sections = data.sections.filter(s =>
    s.active !== false &&
    `${s.code} ${s.title}`.toLowerCase()
      .includes(query.toLowerCase())
  );

  function changeEnrollment(section, dropping) {
    try {
      if (dropping && !window.confirm("Drop this course?")) return;

      commitChange(
        dropping ? "student.dropCourse" : "student.registration",
        current => dropping
          ? dropCourse(current, studentId, section.id)
          : registerCourse(current, studentId, section.id),
        {
          action: dropping ? "Course dropped" : "Course registered",
          targetType: "Enrollment",
          targetId: `${section.id}:${studentId}`,
          previousValue: dropping ? { studentId, sectionId: section.id } : null,
          newValue: dropping ? null : { studentId, sectionId: section.id },
          note: `Student context: ${studentId}`,
        }
      );

      setError(false);
      setMessage(dropping
        ? "Course dropped successfully."
        : "Course registered successfully.");
    } catch (e) {
      setError(true);
      setMessage(e.message);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">FALL 2026</p>
        <h2 className="mt-2 text-3xl font-bold">Course Registration</h2>
        <p className="mt-2">{student?.name} - {studentId}</p>
        <p className="mt-2 text-sm">Acting user: {actor.name}</p>
      </section>

      {message && (
        <p role={error ? "alert" : "status"}
          className={`rounded-xl p-4 ${
            error ? "bg-red-50 text-red-800"
                  : "bg-green-50 text-green-800"
          }`}>
          {message}
        </p>
      )}

      <input
        className="w-full rounded-xl border bg-white p-3"
        placeholder="Search course code or title"
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      <section className="grid gap-4 md:grid-cols-2">
        {sections.map(section => {
          const enrolled = data.enrollments.filter(
            e => e.sectionId === section.id
          );

          const registered = enrolled.some(
            e => e.studentId === studentId
          );

          const academicLocked =
            data.publishedGrades.some(g => g.sectionId === section.id) ||
            data.draftGrades.some(g => g.sectionId === section.id) ||
            data.attendance.some(a => a.sectionId === section.id);

          const seats = Math.max(
            0, section.capacity - enrolled.length
          );

          return (
            <article key={section.id}
              className="rounded-2xl border bg-white p-5 shadow-sm">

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
                Credits: {section.credits ?? "TBA"}
              </p>

              <p className="mt-2 text-sm">
                Available seats: {seats}
              </p>

              <button
                disabled={academicLocked || (!registered && seats === 0)}
                onClick={() => changeEnrollment(section, registered)}
                className={`mt-4 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${
                  registered ? "bg-red-600" : "bg-cyan-600"
                }`}
              >
                {academicLocked ? "Registration Locked" : registered ? "Drop Course" : "Register Course"}
              </button>
            </article>
          );
        })}
      </section>

      {!sections.length && (
        <p className="rounded-xl bg-white p-5">
          No matching sections.
        </p>
      )}
    </div>
  );
}

