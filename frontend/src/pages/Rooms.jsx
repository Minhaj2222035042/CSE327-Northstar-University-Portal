import { useEffect, useRef, useState } from "react";
import { usePortal } from "../context/usePortal";

const fields = {
  building: "🏢 Building", floor: "🔢 Floor", description: "📍 Location",
  start: "Starting point", steps: "Walking directions (one step per line)",
  landmarks: "Nearby landmarks", elevator: "🛗 Elevator", stairs: "↗ Stairs",
  accessibility: "♿ Accessibility", walkingTime: "Verified walking time",
};
const input = "rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 min-w-0";
const action = "rounded-lg bg-cyan-50 px-3 py-2 font-semibold text-cyan-900 hover:bg-cyan-100";

export function Room({ section: s }) {
  const dialog = useRef(null);
  const [directions, setDirections] = useState(false);
  const r = s.classroom || {};
  function open(mode) {
    setDirections(mode);
    dialog.current.showModal();
  }
  const location = <div className="break-words">
    <strong>🚪 {s.room || "Room TBA"}</strong>
    <div>🏢 {r.building || "Building TBA"} · 🔢 Floor {r.floor || "TBA"}</div>
    {s.roomChangedAt && <strong className="text-amber-800">Room updated {String(s.roomChangedAt).slice(0,10)}</strong>}
  </div>;
  return <div className="my-2 space-y-2 whitespace-normal text-sm text-slate-800">
    {location}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={action} onClick={() => open(false)}>Room Details</button>
      <button type="button" className={action} onClick={() => open(true)}>🧭 How to Get There</button>
    </div>
    <dialog ref={dialog} aria-label="Classroom" className="m-auto w-[min(92vw,30rem)] rounded-2xl p-6 text-left shadow-xl backdrop:bg-slate-950/50">
      <div className="space-y-3 break-words">
        <button type="button" className={action+" float-right"} onClick={() => dialog.current.close()}>Close</button>
        <h2 className="text-xl font-bold">{s.code} · Section {s.section}</h2>
        <p>{s.title} · {s.facultyName || "Faculty TBA"}</p>
        <p>🕒 {s.schedule || "Schedule TBA"}</p>
        {location}
        <p>📍 {r.description || "Location description unavailable."}</p>
        {directions ? <>
          <h3 className="font-bold">How to Get There</h3>
          {r.steps?.length ? <>
            <p>From {r.start}</p>
            <ol className="list-decimal space-y-2 pl-5">{r.steps.map((step,i) => <li key={i}>{step}</li>)}</ol>
          </> : <p>Navigation instructions are not available for this classroom.</p>}
          {Object.keys(fields).slice(5).map(k => r[k] && <p key={k}><b>{fields[k]}</b> · {r[k]}</p>)}
        </> : <button className={action} type="button" onClick={() => setDirections(true)}>How to Get There</button>}
      </div>
    </dialog>
  </div>;
}

function Card({ section: s }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <b className="text-cyan-800">{s.code} · Section {s.section}</b>
    <h3 className="font-bold">{s.title}</h3>
    <p className="text-sm">🕒 {s.schedule || "Schedule TBA"} {s.semester}</p>
    <Room section={s} />
  </article>;
}

export function Upcoming({ sections }) {
  const [timestamp, setTimestamp] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setTimestamp(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const now = new Date(timestamp + 6*3600000); // Asia/Dhaka
  const minute = now.getUTCHours()*60 + now.getUTCMinutes();
  const slots = sections.filter(s => s.active).flatMap(section => (section.meetings || []).map(slot => {
    const day = ["sun","mon","tue","wed","thu","fri","sat"].indexOf(slot.day);
    return { section, ...slot, wait: ((day-now.getUTCDay())*1440+slot.start-minute+10080)%10080 };
  })).sort((a,b) => a.wait-b.wait);
  const next = slots[0];
  if (!next) return null;
  return <section><h2 className="mb-2 font-bold">Next weekly class · {next.day.toUpperCase()} {Math.floor(next.start/60)}:{String(next.start%60).padStart(2,"0")}</h2>
    <Card section={next.section} /></section>;
}

export function Finder({ facultyId, title = "Campus Room Finder" }) {
  const { data } = usePortal();
  const [q,setQ] = useState("");
  const [filters,setFilters] = useState({});
  const sections = data.sections.filter(s => s.active && (facultyId === undefined || s.facultyId === facultyId));
  const visible = sections.filter(s => [s.code,s.room,s.classroom?.building].some(value =>
    value?.toLowerCase().replaceAll(" ","").includes(q.toLowerCase().replaceAll(" ",""))) &&
    Object.entries(filters).every(([k,v]) => !v || s.classroom?.[k] === v));
  const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const groups = title === "Class Schedule"
    ? [...days, "Unscheduled"].map(label => {
      const first = s => s.meetings?.filter(slot => slot.day === label.slice(0,3).toLowerCase())
        .sort((a,b) => a.start-b.start)[0];
      return [label, label === "Unscheduled" ? visible.filter(s => !s.meetings?.length)
        : visible.filter(first).sort((a,b) => first(a).start-first(b).start)];
    })
    : title === "Assigned Courses" ? Object.entries(Object.groupBy(visible, s => s.code)) : [["",visible]];
  return <section className="space-y-5">
    <h2 className="text-2xl font-bold">{title}</h2>
    <div className="flex flex-wrap gap-3">
      <input className={input+" grow"} aria-label="Search classrooms" placeholder="Room, course code or building" value={q} onChange={e => setQ(e.target.value)} />
      {["building","floor"].map(k => <select key={k} aria-label={k} className={input} onChange={e => setFilters({...filters,[k]:e.target.value})}>
        <option value="">All {k}s</option>
        {[...new Set(sections.map(s => s.classroom?.[k]).filter(Boolean))].sort().map(v => <option key={v}>{v}</option>)}
      </select>)}
    </div>
    {!visible.length && <p>No matching sections.</p>}
    {groups.filter(([,items]) => items.length).map(([label,items]) => <div key={label}>
      {label && <h3 className="mb-2 text-lg font-bold">{label}</h3>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map(s => <Card section={s} key={s.id} />)}</div>
    </div>)}
  </section>;
}

export function RoomEditor({ sections, apply, pending }) {
  const [room,setRoom] = useState("");
  const record = sections.find(s => s.room === room)?.classroom || {};
  return <details className="rounded-2xl border bg-white p-5">
    <summary className="cursor-pointer font-bold">Manage classroom information</summary>
    <p className="my-3">Save the section assignment first. Verified information applies to every section using this room.</p>
    <select className={input} aria-label="Classroom" value={room} onChange={e => setRoom(e.target.value)}>
      <option value="">Choose a room</option>
      {[...new Set(sections.map(s => s.room).filter(Boolean))].sort().map(v => <option key={v}>{v}</option>)}
    </select>
    {room && <form key={room} className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={async e => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.currentTarget));
      if (await apply("/admin/classrooms","PUT",{ ...payload,room,verified:true })) setRoom("");
    }}>
      {Object.entries(fields).map(([k,label]) => <label key={k} className="grid gap-1 text-sm">{label}
        <textarea name={k} className={input} rows={k === "steps" ? 6 : 2} maxLength={k === "steps" ? 4000 : 300}
          defaultValue={k === "steps" ? record.steps?.join("\n") : record[k]} />
      </label>)}
      <label><input required type="checkbox" /> I verified these details against campus information.</label>
      <button disabled={pending} className={action}>Save classroom information</button>
    </form>}
  </details>;
}
