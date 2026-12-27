import {useState} from "react";
import {Room} from "./Rooms";
import {clock,timetable} from "../services/timetable";
import {exportSchedule} from "../services/scheduleExport";

const scale = 2.4;
const control = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-cyan-50";

function ClassCard({entry, start, lanes, faculty}) {
  const {section:s,lane}=entry;
  return <article tabIndex={0} className="absolute overflow-y-auto break-words rounded-xl border border-l-4 p-2 text-xs text-slate-800 focus:outline-cyan-700"
    style={{top:(entry.start-start)*scale, height:(entry.end-entry.start)*scale,
      left:"calc("+lane*100/lanes+"% + 3px)",width:"calc("+100/lanes+"% - 6px)",
      backgroundColor:s.color[0],borderColor:s.color[1]+"44",borderLeftColor:s.color[1]}}>
    <div className="flex flex-wrap items-center justify-between gap-1">
      <strong className="text-sm" style={{color:s.color[1]}}>{s.code}</strong>
      <span>Sec {s.section}</span>
    </div>
    <h4 className="my-1 font-semibold text-slate-950">{s.title}</h4>
    <p className="tabular-nums">{clock(entry.start)} &ndash; {clock(entry.end)}</p>
    <strong className="my-1 inline-block rounded-md bg-slate-900 px-2 py-1 text-white">{s.room}</strong>
    <p>{s.facultyName}</p>
    {faculty && s.enrolled!=null && <p>{s.enrolled} enrolled</p>}
    <Room section={s} compact />
  </article>;
}

export default function WeeklyTimetable({sections,semester,person,faculty=false}) {
  const model=timetable(sections);
  const {days,start,end,sessions,incomplete}=model;
  const [error,setError]=useState("");
  const metrics=[["Total courses",model.courses],["Total sections",model.sections],["Weekly sessions",sessions.length],
    ["Weekly class hours",model.hours],["Selected semester",semester]];
  const hours=Array.from({length:(end-start)/60},(_,i)=>start+i*60);
  async function download(type){
    setError("");
    try { await exportSchedule(type,{...model,semester,person,faculty}); }
    catch(e){ setError(e.message || "Could not export the schedule."); }
  }
  return <section className="min-w-0 space-y-4" aria-label="Weekly timetable">
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {metrics.map(([label,value])=><div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm last:col-span-2 lg:last:col-span-1">
        <dt className="text-xs font-medium text-slate-500">{label}</dt>
        <dd className="mt-1 text-xl font-bold text-slate-950">{value}</dd>
      </div>)}
    </dl>
    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><h3 className="text-lg font-bold text-slate-950">Weekly Class Routine</h3>
          <p className="text-sm text-slate-600">{person.name} &middot; {person.id} &middot; {semester}</p></div>
        <div className="flex flex-wrap gap-2">
          <button className="rounded-lg bg-cyan-800 px-3 py-2 text-sm font-semibold text-white hover:bg-cyan-900" onClick={()=>download("pdf")}>Download PDF</button>
          <button className={control} onClick={()=>download("print")}>Print Schedule</button>
          <button className={control} onClick={()=>download("csv")}>Download CSV</button>
        </div>
      </div>
      {error && <p role="alert" className="p-4 text-red-700">{error}</p>}
      {!sessions.length ? <p className="border-t border-slate-200 p-6 text-slate-600">{sections.length ?
        "No complete meeting times are recorded." : "No classes for this semester."}</p> :
      <div className="max-h-[76vh] overflow-auto overscroll-x-contain" tabIndex={0} aria-label="Weekly class grid" role="region">
        <div className="grid" style={{gridTemplateColumns:"86px "+days.map(d=>"minmax("+d.lanes*178+"px,"+d.lanes+"fr)").join(" ")}}>
          {["Time",...days.map(d=>d.name)].map((name,i)=><div key={name} className={"sticky top-0 border-r border-slate-700 bg-slate-950 py-3 text-center text-sm font-semibold text-white "+(i?"z-10":"left-0 z-20")}>{name}</div>)}
          <div className="sticky left-0 z-[5] bg-slate-50">
            {hours.map(h=><div key={h} className="border-t border-slate-200 pt-1 text-center text-xs font-semibold tabular-nums text-slate-600" style={{height:60*scale}}>{clock(h)}</div>)}
          </div>
          {days.map(d=><div key={d.key} aria-label={d.name} role="group" className="relative border-l border-slate-200">
            {hours.map(h=><div key={h} className="border-t border-slate-200" style={{height:60*scale}}>
              <div className="h-1/2 border-b border-dashed border-slate-100"/>
            </div>)}
            {d.entries.map(entry=><ClassCard key={entry.section.id+"-"+entry.start} entry={entry} lanes={d.lanes} start={start} faculty={faculty}/>)}
          </div>)}
        </div>
      </div>}
      {!!incomplete.length && <div className="space-y-2 border-t border-slate-200 bg-slate-50 p-4 text-sm">
        <h4 className="font-semibold">Incomplete meeting times</h4>
        {incomplete.map(s=><div key={s.id}><strong>{s.code}</strong> &middot; {s.title} &middot; Sec {s.section} &middot; {s.schedule || "Time TBA"} &middot; {s.facultyName}
          <Room section={s}/></div>)}
      </div>}
    </div>
  </section>;
}
