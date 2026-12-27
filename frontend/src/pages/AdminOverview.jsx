import {usePage} from "./AdminPager";
import { useState,useEffect } from "react";
import { API_URL, request } from "../services/authService";
import { localTime } from "../services/activityExport";
import { Summary } from "./StudentCharts";
import { usePortal } from "../context/usePortal";

const panel="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const button="rounded-lg bg-cyan-800 px-4 py-2 text-sm font-semibold text-white";
const field="rounded-lg border border-slate-300 p-2";
function useReport(path) {
  const [data,set]=useState(null);
  const [error,fail]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    async function load(){
      try {
        const next=await request("/admin/"+path,{signal});
        if(!signal.aborted){set(next);fail("");}
      } catch(e){if(!signal.aborted) fail(e.message);}
    }
    load();
    const timer=setInterval(()=>{if(!document.hidden) load();},20000);
    return ()=>{clearInterval(timer);controller.abort();};
  },[path]);
  return {data,error};
}

export function AdminDashboard({go,history}) {
  const {data:shared}=usePortal();
  const {data,error}=useReport("dashboard");
  if(error) return <p role="alert">{error}</p>;
  if(!data?.counts) return <p>Loading dashboard...</p>;
  const {counts,term,recent}=data;
  return <>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[["Total Students",counts.students,"Students"],["Total Faculty Members",counts.faculty,"Faculty"],
        ["Total Courses",counts.courses,"Courses"],["Total Active Sections",counts.sections,"Sections"],
        ["Current Semester",term?.semester||"Unassigned","Semesters"],["Total Active Enrollments",counts.enrollments,"Enrollments"],
        ["Pending Student Payments",counts.pending,"Payment Verification"],["Total Published Results",counts.results,"Published Results"]]
        .map(([label,value,target])=><button key={label} onClick={()=>go(target)} className={panel+" text-left hover:border-cyan-600"}>
          <span className="text-sm text-slate-600">{label}</span><strong className="mt-2 block text-2xl text-cyan-900">{value}</strong>
        </button>)}
    </section>
    <div className="grid gap-4 md:grid-cols-2">
      {[["Student",shared.students,"Students"],["Faculty",shared.faculty,"Faculty"]].map(([label,people,target])=>
        <section className={panel} key={label}>
          <h3 className="mb-3 text-lg font-bold">{label} Overview</h3>
          {[[true,"Active"],[false,"Inactive"],[null,"No account"]].map(([status,name])=>
            <p className="flex justify-between border-t border-slate-100 py-2 text-sm" key={name}>{name}<strong>{people.filter(p=>p.accountActive===status).length}</strong></p>)}
          <button className={button} onClick={()=>go(target)}>Manage {target}</button>
        </section>)}
    </div>
    <div className="grid gap-4 xl:grid-cols-3">
      {["Student","Faculty","Admin"].map(role=><section key={role} className={panel}>
        <h3 className="font-bold">Recent {role==="Admin"?"Administrative":role} Activities</h3>
        {!recent[role].length && <p className="my-3 text-sm">No activities yet.</p>}
        {recent[role].map(r=><article key={r.id} className="my-3 border-t border-slate-100 pt-3 text-sm">
          <strong>{r.actorName || r.actorId}</strong><p>{r.action} &middot; {r.status}</p>
          <small>{localTime(r.timestamp)}</small></article>)}
        <button className="text-sm font-semibold text-cyan-800" onClick={()=>history(role)}>View all {role.toLowerCase()} activities</button>
      </section>)}
    </div>
  </>;
}

export function SemesterManager({apply,pending}) {
  const {data}=usePortal();
  const term=data.currentTerm;
  return <section className={panel}>
    <h3 className="font-bold">Current semester &middot; {term?.semester || "Unassigned"}</h3>
    <p>{term?.startDate} to {term?.endDate}</p>
    <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={async e=>{
      e.preventDefault();
      const form=e.currentTarget;
      if(window.confirm("Complete the current semester and activate the new one?") &&
        await apply("/admin/semesters","POST",Object.fromEntries(new FormData(form)))) form.reset();
    }}>
      {[["semester","Semester name"],["code","Three-character code"],["start","Start date"],["end","End date"]].map(([name,label],i)=>
        <label key={name} className="grid gap-1">{label}<input required className={field} type={i>1?"date":"text"} name={name}/></label>)}
      <button className={button} disabled={pending}>Create and activate semester</button>
    </form>
  </section>;
}

export function PublishedResults() {
  const {data}=usePortal();
  const [search,set]=useState("");
  const sections=new Map(data.sections.map(s=>[s.id,s]));
  const students=new Map(data.students.map(s=>[s.id,s.name]));
  const list=data.publishedGrades.flatMap(g=>{
    const s=sections.get(g.sectionId);
    return Object.entries(g.grades).map(([id,grade])=>[id,students.get(id),s?.code,s?.section,g.semester,grade]);
  }).filter(r=>r.join(" ").toLowerCase().includes(search.toLowerCase()));
  const [visible,pages]=usePage(list,search);
  return <div className={panel}><input className={field} placeholder="Search published results" value={search} onChange={e=>set(e.target.value)}/>
    {pages}<Table headers={["Student ID","Name","Course","Section","Semester","Grade"]} rows={visible}/></div>;
}

function Table({headers,rows}) {
  if (!rows.length) return <p className="py-3 text-sm text-slate-600">No records available.</p>;
  return <div className="mt-3 overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm [&_td]:p-2 [&_th]:p-2">
    <thead className="bg-slate-100"><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr className="border-b border-slate-100" key={i}>{row.map((v,j)=><td key={j}>{v??"-"}</td>)}</tr>)}</tbody>
  </table></div>;
}
const gpa=n=>n==null?"Unavailable":Number(n).toFixed(2);

export default function PersonOverview({directory,id,back}) {
  const faculty=directory==="faculty";
  const role=faculty?"Faculty":"Student";
  const {data,error}=useReport(directory+"/"+encodeURIComponent(id)+"/overview");
  return <div className="space-y-4">
    <button className={button} onClick={back}>Back to {role} Management</button>
    {error?<p role="alert">{error}</p>:!data?<p>Loading profile...</p>:<Profile data={data} faculty={faculty}/>}
  </div>;
}
function Profile({data,faculty}) {
  const {profile:p,term,sections,academic,grades,results,materials,payments}=data;
  const courses=sections.filter(s=>s.current);
  const list=rows=><Table headers={["Course","Title","Section","Semester","Room","Schedule",...(faculty?["Sessions submitted","Grades published"]:[])]}
    rows={rows.map(s=>[s.code,s.title,s.section,s.semester || (s.current ? term?.semester : "Unspecified"),s.room,s.schedule,
      ...(faculty?[s.sessions ? s.sessions+" recorded" : "None submitted",s.published ? s.published+" / "+s.enrolled : "Unpublished"]:[])])}/>;
  return <>
    <section className={panel}>
      <h3 className="text-xl font-bold">{p.name} &middot; {p.id}</h3>
      <p className="my-2 text-sm">{p.department} &middot; {p.email} &middot; {p.phone}</p>
      <p>Account &middot; {p.accountActive==null?"No account":p.accountActive?"Active":"Inactive"}</p>
      <p>Current semester &middot; {term?.semester || "Unassigned"}</p>
      {!faculty && <div className="mt-3 flex flex-wrap gap-5 font-semibold">
        <span>Current CGPA {gpa(academic.cgpa)}</span><span>Previous semester GPA {gpa(results.at(-1)?.gpa)}</span>
        <span>Completed credits {academic.completedCredits}</span>
      </div>}
    </section>
    <section className={panel}><h3 className="font-bold">Current courses</h3>{list(courses)}</section>
    {faculty?<><section className={panel}><h3 className="font-bold">Previous courses</h3>{list(sections.filter(s=>!s.current))}</section>
      <section className={panel}><h3 className="font-bold">Uploaded study materials</h3>
        <Table headers={["Title","Filename","Course","Section","Semester"]} rows={materials.map(m=>[m.title,
          <a key={m.id} className="text-cyan-800 underline" target="_blank" rel="noreferrer"
            href={API_URL+"/materials/"+m.id+(m.mime==="application/pdf"?"/preview":"/download")}>{m.filename}</a>,
          m.code,m.section,m.semester])}/>
      </section></>:<>
      <Summary kind="attendance" semester={term?.semester} records={data.attendance}/>
      <Summary kind="result" records={results}/>
      <section className={panel}><h3 className="font-bold">Semester history</h3>
        <Table headers={["Semester","GPA","CGPA","Credits earned"]} rows={results.map(r=>[r.semester,gpa(r.gpa),gpa(r.cgpa),r.earned])}/>
        {list(sections.filter(s=>!s.current))}
      </section>
      <section className={panel}><h3 className="font-bold">Published grades</h3>
        <Table headers={["Semester","Course","Section","Grade"]} rows={grades.map(g=>{
          const s=sections.find(s=>s.id===g.sectionId);
          return [g.semester,s?.code,s?.section,g.grade];
        })}/>
      </section>
      <section className={panel}><h3 className="font-bold">Payment status</h3>
        <Table headers={["Payment","Date","Amount (BDT)","Status"]} rows={payments.map(r=>[r.id,r.date,r.amount,r.status])}/>
      </section>
    </>}
  </>;
}
