import { useEffect, useState } from "react";
import { request } from "../services/authService.js";

const labels = { eligible: "Eligible", conditional: "Needs confirmation", ineligible: "Ineligible" };

export default function StudentCourseAdvisor({ onReview }) {
  const [query, setQuery] = useState(null);
  const [semester, setSemester] = useState("");
  const [budget, setBudget] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    request(`/students/me/recommendations?${query.params}`, { signal: controller.signal })
      .then(setResult)
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query]);

  function generate(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (semester) params.set("semester", semester);
    if (budget) params.set("creditBudget", budget);
    setError("");
    setLoading(true);
    setQuery({ params });
  }

  const suggested = new Set(result?.suggestedSections.map(section => section.sectionId));
  return <div className="space-y-6">
    <section className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
      <h2 className="text-3xl font-bold">Course Advisor</h2>
      <p className="mt-2 text-slate-200">Plan a semester using your published academic history and available sections.</p>
    </section>
    <form onSubmit={generate} className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      {result?.terms.length > 0 && <label className="grid gap-1">
        Semester
        <select className="rounded-lg border border-slate-300 p-2" value={semester} onChange={event => setSemester(event.target.value)}>
          <option value="">Available terms</option>
          {result.terms.map(term => <option key={term}>{term}</option>)}
        </select>
      </label>}
      <label className="grid gap-1">
        Planning credit budget (optional)
        <input className="rounded-lg border border-slate-300 p-2" type="number" min="1" max="99" step="1"
          value={budget} onChange={event => setBudget(event.target.value)} />
      </label>
      <button disabled={loading} className="rounded-lg bg-cyan-700 px-4 py-2 font-semibold text-white disabled:opacity-50">
        {loading ? "Generating…" : "Generate recommendations"}
      </button>
    </form>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-900">{error}</p>}
    {result && <>
      <p role="status" className="font-semibold text-slate-800">
        Suggested schedule · {result.totalRecommendedCredits} credits{result.semester ? ` · ${result.semester}` : ""}
      </p>
      {!result.constraints.publishedHistoryAvailable && <p>No published grades are available for advising.</p>}
      {!result.recommendations.length && <p>No courses are available for advising.</p>}
      {result.recommendations.map(course => <article key={course.id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
        <p className="font-semibold text-cyan-800">{course.code} · {labels[course.status]}{course.rank ? ` · Rank ${course.rank}` : ""}</p>
        <h3 className="text-lg font-bold">{course.title}</h3>
        <p>{course.credits ?? "Unknown"} credits</p>
        <ul className="list-disc pl-5 text-slate-700">
          {[...course.reasons, ...course.rejectionReasons].map(reason => <li key={reason}>{reason}</li>)}
          {course.prerequisites.map(rule => <li key={rule.code}>{rule.code} · {rule.met ? "Completed" : "Missing"}</li>)}
        </ul>
        {course.sections.map(section => <div className="rounded-lg bg-slate-50 p-3 text-sm" key={section.id}>
          <p className="font-semibold">Section {section.section} · {section.availableSeats} seats{suggested.has(section.id) ? " · In suggested schedule" : ""}</p>
          <p>{section.schedule || "Schedule unavailable"} · {section.faculty || "Faculty to be announced"}</p>
          {section.reasons.map(reason => <p key={reason}>{reason}</p>)}
        </div>)}
        {course.status === "eligible" && onReview && <button type="button"
          className="rounded-lg bg-cyan-50 px-3 py-2 font-semibold text-cyan-800" onClick={() => onReview(course.code)}>
          Review registration
        </button>}
      </article>)}
    </>}
  </div>;
}
