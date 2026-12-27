import { useEffect, useRef, useState } from "react";
import {draw,download,label,details} from "../services/chartPresentation";
import {usePortalQuery} from "../hooks/usePortalQuery";

export function Summary({ kind, semester, records, base = "/student" }) {
  const bars = kind === "attendance";
  const query = bars ? "?semester=" + encodeURIComponent(semester) : "";
  const report = usePortalQuery(records ? null : base + "/" + kind + "-summary" + query);
  const rows = records ?? report.data?.rows;
  const [actionError,setError] = useState("");
  const error = report.error || actionError;
  const [full, setFull] = useState(false);
  const canvas = useRef(null), panel = useRef(null);
  const title = bars ? "Attendance Summary - " + semester : "Result Summary";
  useEffect(() => {
    const resize = () => setFull(document.fullscreenElement === panel.current);
    document.addEventListener("fullscreenchange", resize);
    return () => document.removeEventListener("fullscreenchange", resize);
  }, []);
  useEffect(() => {
    if (!rows?.length) return;
    const chart = draw(canvas.current, rows, bars, title);
    return () => chart.destroy();
  }, [rows, bars, title]);
  async function action(event, type) {
    setError("");
    event.currentTarget.closest("details").open = false;
    try {
      if (type === "full") await (full ? document.exitFullscreen() : panel.current.requestFullscreen());
      else await download(type, canvas.current, rows, title);
    } catch (e) { setError(e.message); }
  }
  return <section ref={panel} className="relative min-w-0 rounded-xl border border-slate-200 bg-white p-4">
    <h3 className={rows?.length ? "sr-only" : "font-bold text-emerald-700"}>{title}</h3>
    {rows?.length > 0 ? <>
      <details className="absolute right-4 top-3 z-10 text-right">
        <summary aria-label={title + " menu"} className="inline-block cursor-pointer px-2 text-xl">☰</summary>
        <div className="grid rounded-lg border border-slate-200 bg-white p-2 text-sm shadow-md">
          {[[full ? "Exit fullscreen" : "View fullscreen","full"],["Download PNG","png"],["Download PDF","pdf"],["Export CSV","csv"]]
            .map(([name,type]) => <button key={type} className="p-2 text-left hover:bg-slate-100" onClick={e => action(e,type)}>{name}</button>)}
        </div>
      </details>
      <div className="overflow-x-auto">
        <div className="relative" style={{ minWidth: Math.max(360, rows.length * 116 + 55), height: full ? "88vh" : 380 }}>
          <canvas ref={canvas} role="img" aria-label={title}>{rows.map(r => label(r) + " " + details(r).join(", ")).join(". ")}</canvas>
        </div>
      </div>
      {bars && rows.some(r => r.planned == null || r.unmarked) && <p className="text-xs text-slate-600">
        Bars show marked classes and known remaining sessions. Unmarked sessions are excluded.
      </p>}
    </> : !error && <p className="py-6 text-sm text-slate-500">{!rows ? "Loading…" : bars ?
      "No attendance records for " + semester + "." : "No finalized semester results."}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
export default function StudentCharts({ semester, base }) {
  return <><Summary base={base} key={semester} kind="attendance" semester={semester} /><Summary base={base} kind="result" /></>;
}
