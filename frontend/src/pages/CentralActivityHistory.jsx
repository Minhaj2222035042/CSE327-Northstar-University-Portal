import { useEffect, useRef, useState } from "react";
import { request } from "../services/authService";
import { exportActivities, cells, columns } from "../services/activityExport";
import { usePortal } from "../context/usePortal";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field = "max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-40";
const primary = "rounded-lg bg-cyan-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";
const colors = {Student:"bg-blue-100 text-blue-800",Faculty:"bg-purple-100 text-purple-800",
  Admin:"bg-green-100 text-green-800",Successful:"bg-green-100 text-green-800",
  Pending:"bg-orange-100 text-orange-800",Failed:"bg-red-100 text-red-800",System:"bg-gray-100 text-gray-700"};
const day = offset => new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Dhaka"}).format(Date.now()-offset*86400000);
const defaults = {role:"",page:1,limit:10,sort:"newest"};
const endpoint = "/admin/activities";
function Badge({value}) {
  return <span className={"rounded-full px-2 py-1 text-xs font-semibold "+colors[value]}>{value}</span>;
}
function Value({value}) {
  if (value == null) return "Unavailable";
  if (Array.isArray(value)) return value.join(", ") || "Unavailable";
  if (typeof value !== "object") return String(value);
  return <ul>{Object.entries(value).map(([k,v])=><li key={k}>{k.replaceAll("_"," ")} &middot; <Value value={v}/></li>)}</ul>;
}
function Details({row,close}) {
  const ref=useRef(null);
  useEffect(()=>{ref.current.showModal?.();},[]);
  return <dialog ref={ref} onClose={close} className="m-auto max-h-[85vh] w-[min(94vw,620px)] rounded-2xl p-6 backdrop:bg-slate-950/50">
    <div className="flex justify-between"><h3 className="text-xl font-bold">Activity #{row.id}</h3>
      <button className={field} onClick={close}>Close</button></div>
    <dl className="mt-4 grid grid-cols-[1fr_2fr] gap-3 text-sm">
      {[...columns,"Previous value","Updated value"].map((label,i)=><div key={label} className="contents">
        <dt className="font-semibold">{label}</dt><dd className="break-words"><Value value={[...cells(row),row.previousValue,row.newValue][i] || "-"}/></dd>
      </div>)}
    </dl>
  </dialog>;
}

export default function CentralActivityHistory({initialRole=""}) {
  const {can}=usePortal();
  const [filters,set]=useState({...defaults,role:initialRole});
  const [summary,setSummary]=useState({});
  const [result,setResult]=useState(null);
  const [error,fail]=useState("");
  const [detail,show]=useState(null);
  const [busy,working]=useState(false);
  const allowed=can("admin.activityHistory");
  const query=new URLSearchParams(filters).toString();
  const change=patch=>set(old=>({...old,page:1,...patch}));
  useEffect(()=>{
    if (!allowed) return;
    const controller=new AbortController();
    const {signal}=controller;
    let loading=false;
    async function load() {
      if (loading) return;
      loading=true;
      try {
        const [page,meta]=await Promise.all([request(endpoint+"?"+query,{signal}),request(endpoint+"/summary",{signal})]);
        if (!signal.aborted) {setResult({...page,query});setSummary(meta);fail("");}
      } catch(e) {if (!signal.aborted) fail(e.message);}
      finally {loading=false;}
    }
    const start=setTimeout(load,150);
    const timer=setInterval(()=>{if (!document.hidden) load();},15000);
    return ()=>{clearTimeout(start);clearInterval(timer);controller.abort();};
  },[query,allowed]);
  if (!allowed) return <p>Permission denied.</p>;
  const {counts={},options={}}=summary;
  const ready=result?.query===query;
  const rows=ready?result.rows:[];
  const pages=Math.max(1,Math.ceil((result?.total||0)/filters.limit));
  async function download(type) {
    working(true);
    try {
      const all=[];
      for(let page=1;page<=Math.ceil(result.total/50);page++) {
        const response=await request(endpoint+"?"+new URLSearchParams({...filters,limit:50,page}));
        if (response.total!==result.total) throw Error("Activity list changed. Refresh and retry the export.");
        all.push(...response.rows);
      }
      await exportActivities(all,type);
    } catch(e) {fail(e.message);} finally {working(false);}
  }
  return <div className="min-w-0 space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-6 text-white">
      <h2 className="text-2xl font-bold">Activity History</h2><p className="mt-2 text-sm">Read-only audit records &middot; Bangladesh time</p>
    </header>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
      {[["Total","total"],["Student","Student"],["Faculty","Faculty"],["Admin","Admin"],["Today's","today"]].map(([label,key])=>
        <button key={key} className={panel+" text-left"} onClick={()=>set({...defaults,...(key==="today"?{from:day(0),to:day(0)}:{role:key==="total"?"":key})})}>
          <span className="text-sm text-slate-600">{label} Activities</span><strong className="block text-2xl">{counts[key]??"-"}</strong></button>)}
    </div>
    <section className={panel}>
      <nav className="flex flex-wrap gap-2" aria-label="Activity categories">
        {["","Student","Faculty","Admin"].map(role=><button key={role} className={filters.role===role?primary:field}
          aria-pressed={filters.role===role} onClick={()=>change({role})}>{role||"All"} Activities</button>)}
      </nav>
      <div className="my-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1 text-sm">User ID or name<input className={field} placeholder="Search activity"
          value={filters.search||""} onChange={e=>change({search:e.target.value})}/></label>
        {Object.entries({role:["Student","Faculty","Admin","System"],action:options.action,department:options.department,
          semester:options.semester,course:options.course,section:options.section,status:["Successful","Failed","Pending"]}).map(([key,values])=>
          <label key={key} className="grid min-w-0 gap-1 text-sm">{key==="action"?"Activity type":key[0].toUpperCase()+key.slice(1)}
            <select className={field} value={filters[key]||""} onChange={e=>change({[key]:e.target.value})}>
              <option value="">All</option>{values?.map(v=><option key={v}>{v}</option>)}
            </select></label>)}
        {["from","to"].map(k=><label key={k} className="grid gap-1 text-sm">{k==="from"?"From":"To"}
          <input className={field} type="date" value={filters[k]||""} onChange={e=>change({[k]:e.target.value})}/></label>)}
        <label className="grid gap-1 text-sm">Order<select className={field} value={filters.sort} onChange={e=>change({sort:e.target.value})}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
        <label className="grid gap-1 text-sm">Records per page<select className={field} value={filters.limit} onChange={e=>change({limit:Number(e.target.value)})}>
          {[10,25,50].map(n=><option key={n}>{n}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap gap-2">
        {[1,7,30].map(n=><button className={field} key={n} onClick={()=>change({from:day(n-1),to:day(0)})}>{n===1?"Today":"Last "+n+" Days"}</button>)}
        <button className={field} onClick={()=>set(defaults)}>Clear Filters</button>
        {["CSV","PDF"].map(t=><button key={t} className={primary} disabled={!rows.length||busy} onClick={()=>download(t)}>Export {t}</button>)}
        {busy && <span>Preparing export...</span>}
      </div>
    </section>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <section className={panel}>
      {!ready ? !error && "Loading activities..." : !rows.length ? "No matching activity records." :
      <div className="overflow-x-auto"><table className="w-full text-left text-sm [&_td]:p-3 [&_th]:p-3">
        <thead className="whitespace-nowrap bg-slate-100"><tr>{[...columns,"Details"].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr className="border-b border-slate-100" key={r.id}>
          {cells(r).map((value,i)=><td key={i} className={i===10?"min-w-48":"whitespace-nowrap"}>
            {i===1||i===11?<Badge value={value}/>:value||"-"}</td>)}
          <td><button className={field} onClick={()=>show(r)}>View Details</button></td>
        </tr>)}</tbody>
      </table></div>}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <button disabled={filters.page===1} className={field} onClick={()=>change({page:filters.page-1})}>Previous</button>
        Page {filters.page} of {pages} &middot; {result?.total||0} records
        <button disabled={filters.page>=pages} className={field} onClick={()=>change({page:filters.page+1})}>Next</button>
      </div>
    </section>
    {detail && <Details row={detail} close={()=>show(null)}/>}
  </div>;
}
