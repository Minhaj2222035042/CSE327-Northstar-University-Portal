import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import { request } from "../services/authService";

const blue = "#7CB5EC", gray = "#404040", green = "#90EE90";
const fixed = n => n == null ? "—" : n.toFixed(2);
const change = n => n > 0 ? "+" + fixed(n) : fixed(n);
const label = r => r.code ? r.code + " (" + r.section + ")" : r.semester.replace(/ (\d{4})$/, " ($1)");
function details(r) {
  return r.code ? [r.title, "Faculty: " + (r.faculty || "Unassigned"),
    "Planned: " + (r.planned ?? "Unknown"), "Present (incl. late): " + r.present,
    "Absent: " + r.absent, "Unmarked: " + r.unmarked, "Remaining: " + (r.remaining ?? "Unknown"),
    "Attendance: " + (r.percentage == null ? "—" : fixed(r.percentage) + "%")]
    : ["CGPA: " + fixed(r.cgpa), "GPA: " + fixed(r.gpa), "Earned credits: " + r.earned,
      "Cumulative credits: " + r.cumulativeEarned, "GPA change: " + change(r.gpaChange),
      "CGPA change: " + change(r.cgpaChange)];
}

function draw(canvas, rows, bars, title) {
  const series = bars ? [["Present", green], ["Absent", gray], ["Remaining", blue]]
    : [["CGPA", blue], ["GPA", gray]];
  const datasets = series.map(([name, color], index) => ({
    label: name, backgroundColor: color, borderColor: color, maxBarThickness: 78,
    pointStyle: index ? "rectRot" : "circle", pointRadius: index ? 4 : 6, borderWidth: bars ? 0 : 2,
    data: rows.map(row => {
      const value = row[name.toLowerCase()];
      const total = row.present + row.absent + (row.remaining ?? 0);
      return bars ? (total ? 100 * value / total : 0) : value;
    }),
  }));
  return new Chart(canvas, {
    type: bars ? "bar" : "line", data: { labels: rows.map(label), datasets },
    options: {
      maintainAspectRatio: false, animation: { duration: 450 },
      interaction: { mode: "index", axis: "x", intersect: false },
      scales: {
        x: { stacked: bars, offset: true, grid: { display: false }, ticks: { autoSkip: false, maxRotation: 0 } },
        y: { stacked: bars, min: 0, max: bars ? 100 : 4, grid: { color: "#edf0f3" },
          ticks: { maxTicksLimit: 6, callback: n => bars ? n + "%" : fixed(n) } },
      },
      plugins: {
        title: { display: true, text: title, color: "#087650", align: "start",
          font: { size: 17 }, padding: { bottom: 44, top: 6 } },
        legend: { position: "bottom", reverse: bars, onClick: () => {},
          labels: { padding: 20, usePointStyle: !bars, boxWidth: 14 } },
        tooltip: { callbacks: {
          title: items => label(rows[items[0].dataIndex]),
          beforeBody: items => details(rows[items[0].dataIndex]),
          label: () => "",
        } },
      },
    },
    plugins: [{
      id: "summaryLabels",
      beforeDraw({ ctx, width, height }) {
        ctx.save();
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      },
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "600 12px sans-serif";
        rows.forEach((row, i) => {
          const points = datasets.map((_, j) => chart.getDatasetMeta(j).data[i]);
          points.forEach(({ x, y, base }, j) => {
            const value = row[series[j][0].toLowerCase()];
            if (bars && !value) return;
            ctx.fillStyle = bars && j === 1 ? "#fff" : "#172536";
            if (bars) {
              ctx.font = "600 " + Math.min(13, Math.max(9, Math.abs(base-y)-1)) + "px sans-serif";
              ctx.fillText(value, x, (base + y) / 2);
            } else {
              const close = Math.abs(points[0].y - points[1].y) < 23;
              ctx.fillStyle = j ? gray : "#24659d";
              ctx.fillText(fixed(value), x + (close ? (j ? 19 : -19) : 0), y - 15);
            }
          });
        });
        ctx.restore();
      },
    }],
  });
}

async function download(type, canvas, rows, title) {
  const link = document.createElement("a");
  link.download = title + "." + type;
  if (type === "pdf") {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ orientation: "landscape" });
    const height = Math.min(190, 277 * canvas.height / canvas.width);
    pdf.addImage(canvas, "PNG", 10, 10, height * canvas.width / canvas.height, height);
    pdf.save(link.download);
    return;
  }
  if (type === "csv") {
    const quote = value => {
      let text = String(value ?? "");
      if (typeof value === "string" && /^\s*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const keys = Object.keys(rows[0]);
    const csv = [keys, ...rows.map(r => keys.map(key => r[key]))].map(line => line.map(quote).join(",")).join("\r\n");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  } else link.href = canvas.toDataURL();
  link.click();
  if (type === "csv") setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Summary({ kind, semester, records, base = "/student" }) {
  const bars = kind === "attendance";
  const [fetched, setRows] = useState(null);
  const rows = records ?? fetched;
  const [error, setError] = useState("");
  const [full, setFull] = useState(false);
  const canvas = useRef(null), panel = useRef(null);
  const title = bars ? "Attendance Summary - " + semester : "Result Summary";
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const query = bars ? "?semester=" + encodeURIComponent(semester) : "";
        const result = await request(base + "/" + kind + "-summary" + query, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setRows(old => JSON.stringify(old) === JSON.stringify(result.rows) ? old : result.rows);
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted) { setRows(null); setError(e.message); }
      } finally { busy = false; }
    }
    if (!records) refresh();
    const timer = records ? null : setInterval(refresh, 30000);
    if (!records) document.addEventListener("visibilitychange", refresh);
    const resize = () => setFull(document.fullscreenElement === panel.current);
    document.addEventListener("fullscreenchange", resize);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      document.removeEventListener("fullscreenchange", resize);
    };
  }, [kind, bars, semester, records, base]);
  useEffect(() => {
    if (!rows?.length) return;
    const chart = draw(canvas.current, rows, bars, title);
    return () => chart.destroy();
  }, [rows, bars, title]);
  async function action(event, type) {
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
