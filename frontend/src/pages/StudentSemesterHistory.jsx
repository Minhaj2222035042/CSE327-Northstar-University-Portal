import { useState } from "react";
import { usePortal } from "../context/usePortal.js";
import { getEnrolledSections, getStudentGrades } from "../services/portalSelectors.js";
import { compareSemesters, formatGpa, getAcademicProgress, semesterName, semesterOrder } from "../services/academicProgress.js";
import { GpaChart } from "./AcademicDashboardWidgets.jsx";

const CURRENT_SEMESTER = semesterName(import.meta.env.VITE_CURRENT_SEMESTER || "Fall 2026");
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export default function StudentSemesterHistory() {
  const { data, role, actor, selectedStudentId } = usePortal();
  const studentId = role === "Admin" ? selectedStudentId : actor.id;
  const courses = getEnrolledSections(data, studentId);
  const grades = getStudentGrades(data, studentId);
  const summary = data.academicSummaries?.find(item => item.studentId === studentId);
  const progress = getAcademicProgress(courses, grades, summary);
  const [chosen, setChosen] = useState("");
  const dated = progress.terms.filter(term => semesterOrder(term.semester) !== null).sort((a, b) => compareSemesters(b.semester, a.semester));
  const undated = progress.terms.filter(term => semesterOrder(term.semester) === null);
  const terms = [...dated, ...undated];
  const currentOrder = semesterOrder(CURRENT_SEMESTER);
  // Open the latest previous semester first, if it is available.
  const previous = dated.find(term => currentOrder !== null && semesterOrder(term.semester) < currentOrder);
  const selected = terms.find(term => term.semester === chosen) || previous || terms[0];
  const index = dated.indexOf(selected);
  const displayTerm = name => name === "Unspecified" ? "Term not recorded" : name;
  const rows = new Map((selected?.courses ?? []).map(course => [course.id, { ...course, grade: null, point: null }]));
  for (const grade of selected?.grades ?? []) rows.set(grade.id, { ...rows.get(grade.id), ...grade });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
        <p className="text-sm text-cyan-300">Academic Records</p>
        <h2 className="mt-2 text-3xl font-bold">Semester History</h2>
        <p className="mt-2 text-sm text-slate-300">Browse your previous courses, published grades and academic progress.</p>
        <p className="mt-2 text-sm text-cyan-200">Configured semester: {CURRENT_SEMESTER}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Cumulative CGPA", formatGpa(progress.cgpa)],
          ["Completed Credits", progress.completedCredits ?? "N/A"],
          ["Dated Semesters", dated.length],
        ].map(([label, value]) => (
          <div key={label} className={panel}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </section>

      {undated.length > 0 && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {data.capabilities?.sectionTerms === false
            ? "The connected database does not support section semesters."
            : "Some records have no recognizable semester. They are listed separately and excluded from the dated trend."}
        </p>
      )}
      <GpaChart progress={progress} />

      <section className={panel}>
        <h3 className="text-lg font-bold text-slate-900">Select Semester</h3>
        {!selected ? <p className="mt-4 text-sm text-slate-500">No academic history is available yet.</p> : (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" disabled={index < 0 || index >= dated.length - 1} aria-label="Previous semester"
                onClick={() => setChosen(terms[index + 1].semester)}
                className="rounded-xl border border-slate-200 px-4 py-3 disabled:opacity-40">Older</button>
              <select aria-label="Select semester" value={selected.semester} onChange={event => setChosen(event.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold">
                {terms.map(term => <option key={term.semester} value={term.semester}>{displayTerm(term.semester)}{term.semester === CURRENT_SEMESTER ? " (Current)" : ""}</option>)}
              </select>
              <button type="button" disabled={index <= 0} aria-label="Next semester"
                onClick={() => setChosen(terms[index - 1].semester)}
                className="rounded-xl border border-slate-200 px-4 py-3 disabled:opacity-40">Newer</button>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                ["Semester GPA", formatGpa(selected.gpa)],
                ["CGPA through semester", formatGpa(selected.cgpa)],
                ["Semester graded credits", selected.gradedCredits ?? "N/A"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {selected && (
        <section className={panel}>
          <h3 className="text-lg font-bold text-slate-900">{displayTerm(selected.semester)} · Course Records</h3>
          {!rows.size ? <p className="mt-4 text-sm text-slate-500">No course-level records were returned for this semester.</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[550px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>{["Course", "Section", "Credits", "Grade", "Grade Point"].map(label => <th key={label} className="px-4 py-3">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {[...rows.values()].map(record => (
                    <tr key={record.id} className="border-b border-slate-100">
                      <td className="px-4 py-3"><strong>{record.code}</strong><p className="text-xs text-slate-500">{record.title}</p></td>
                      <td className="px-4 py-3">{record.section ?? "TBA"}</td>
                      <td className="px-4 py-3">{record.credits ?? "TBA"}</td>
                      <td className="px-4 py-3">{record.grade ?? "Not published"}</td>
                      <td className="px-4 py-3">{formatGpa(record.point)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
