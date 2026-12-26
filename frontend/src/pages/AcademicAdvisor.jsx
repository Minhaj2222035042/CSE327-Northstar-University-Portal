import { useEffect, useState } from "react";
import { request } from "../services/authService.js";

const base = "/student/ai/";
const button = "rounded-lg bg-cyan-800 px-4 py-2 font-semibold text-white hover:bg-cyan-900 disabled:opacity-50";
const input = "block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2";

export default function AcademicAdvisor() {
  const [stats, setStats] = useState(null);
  const [goal, setGoal] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const update = () => request(base + "analysis", { signal: controller.signal }).then(setStats).catch(() => {
      if (!controller.signal.aborted) setStats({});
    });
    update();
    const timer = setInterval(update, 30000);
    return () => { clearInterval(timer); controller.abort(); };
  }, []);

  async function send(path, body = {}) {
    setBusy(true);
    setError("");
    try {
      const result = await request(base + path, { method: "POST", body: JSON.stringify(body), timeout: 32000 });
      if (path === "target-cgpa") setGoal(result.message);
      else setMessages(old => [...old.slice(-3), { ...result, question: body.message }]);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-4 rounded-2xl border border-cyan-200 bg-cyan-50/60 p-6 text-sm text-slate-800">
    <h2 className="text-xl font-bold text-slate-950">AI Academic Advisor</h2>
    <div className="flex flex-wrap gap-x-8 gap-y-2">
      <span>Current CGPA <strong>{stats?.cgpa ?? "—"}</strong></span>
      <span>Previous semester GPA <strong>{stats?.previousGpa ?? "—"}</strong></span>
      <span>Trend <strong>{stats?.trend ?? "—"}</strong></span>
    </div>
    <p>{!stats ? "Loading academic progress…" : stats.summary ? "Local suggestion · " + stats.summary : "Academic analysis unavailable."}</p>
    <form className="flex flex-wrap items-end gap-3" onChange={() => setGoal("")} onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      send("target-cgpa", { target: Number(fields.get("goal")), credits: Number(fields.get("hours")) });
    }}>
      <label>Target CGPA<input className={input} name="goal" type="number" min="0" max="4" step=".01" required placeholder="3.50" /></label>
      <label>Next semester credits<input className={input} name="hours" type="number" min="1" max="99" required placeholder="15" /></label>
      <button className={button} disabled={busy}>Calculate GPA</button>
    </form>
    {goal && <p role="status">{goal}</p>}
    <div className="flex flex-wrap gap-3">
      <button className={button} disabled={busy} onClick={() => send("suggestions")}>Generate AI Suggestions</button>
      <button className={button} disabled={busy} onClick={() => send("study-plan")}>Generate Study Plan</button>
    </div>
    <p>Records and questions stay in the portal. Gemini receives only a generic study topic.</p>
    <form className="flex gap-2" onSubmit={event => {
      event.preventDefault();
      const field = event.currentTarget.elements.question;
      send("chat", { message: field.value });
      field.value = "";
    }}>
      <input className={input} aria-label="Study question" name="question" maxLength={500} required placeholder="How can I prepare for exams?" />
      <button disabled={busy} className={button + " shrink-0"}>Ask AI</button>
    </form>
    <div aria-live="polite" className="space-y-3">
      {busy && <p>Preparing your answer…</p>}
      {error && <p role="alert">{error}</p>}
      {messages.slice().reverse().map((item, index) => <article className="space-y-2 rounded-xl bg-white p-4" key={index}>
        {item.question && <p className="break-words font-semibold">{item.question}</p>}
        <strong>Local · Rule-based advice</strong>
        {item.local?.map(line => <p key={line}>{line}</p>)}
        {item.ai ? <><strong>Gemini · AI study strategy</strong><p className="whitespace-pre-line">{item.ai}</p></> : <p>Gemini unavailable. Showing local advice only.</p>}
      </article>)}
    </div>
  </section>;
}
