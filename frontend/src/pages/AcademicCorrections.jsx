import { confirmAction } from "../components/common/confirmAction";
import {useEffect,useState} from "react";
import {usePortal} from "../context/usePortal";
import {request} from "../services/authService";
import {gradePoints} from "../services/academicPolicy";

const field="rounded-lg border border-slate-300 bg-white p-2 text-sm min-w-0";
const button="rounded-lg bg-cyan-800 px-4 py-2 font-semibold text-white disabled:opacity-40";
const panel="rounded-2xl border bg-white p-5 space-y-4";

export default function AcademicCorrections(){
  const {data}=usePortal();
  const [search,filter]=useState("");
  const [section,select]=useState("");
  const term=search.trim().toLowerCase();
  const students=new Set(data.students.filter(s=>term && (s.id+" "+s.name).toLowerCase().includes(term)).map(s=>s.id));
  const enrolled=new Set(data.enrollments.filter(e=>students.has(e.studentId)).map(e=>e.sectionId));
  const matches=data.sections.filter(s=>s.enrolled && (enrolled.has(s.id) ||
    [s.id,s.code,s.section,s.semester,s.facultyId,s.title].join(" ").toLowerCase().includes(term)));
  return <section className={panel}>
    <h3 className="font-bold">Correct an existing academic record</h3>
    <p className="text-sm">Search by student ID or name, course code, section, semester or faculty ID. Changes are recorded in Activity History.</p>
    <div className="flex flex-wrap gap-3">
      <input className={field+" flex-1"} aria-label="Search academic records" placeholder="Search academic records" value={search} onChange={e=>{filter(e.target.value);select("");}}/>
      <select className={field} aria-label="Correction section" value={section} onChange={e=>select(e.target.value)}>
        <option value="">Choose a section ({matches.length} matches)</option>
        {matches.map(s=><option key={s.id} value={s.id}>{s.code} / {s.section} / {s.semester || "Unspecified"} / {s.facultyId}</option>)}
      </select>
    </div>
    {!matches.length && <p>No matching enrolled sections.</p>}
    {section && <Records key={section} section={section} students={students}/>}
  </section>;
}

function Records({section,students}){
  const {data,commitChange}=usePortal();
  const [records,set]=useState(null);
  const [student,select]=useState("");
  const [revision,reload]=useState(0);
  const [busy,wait]=useState(false);
  const [message,notify]=useState(null);
  const url="/admin/sections/"+encodeURIComponent(section);
  useEffect(()=>{
    const controller=new AbortController();
    request(url+"/records",{signal:controller.signal}).then(set).catch(e=>{
      if(!controller.signal.aborted)notify({error:e.message});
    });
    return ()=>controller.abort();
  },[url,revision]);
  const person=records?.roster.find(r=>r.id===student);
  async function apply(payload){
    const course=data.sections.find(s=>s.id===section);
    const change=payload.action==="attendance" ? payload.date+" • "+payload.expected+" → "+payload.mark :
      payload.grade ? gradeLabel(person.grade)+" → "+gradeLabel(payload.grade) :
      payload.action==="reopen" ? "Reopen "+person.grade+" for review" : "Relock "+person.grade+" without publishing";
    const review=[course.code+" / "+course.section+" / "+(course.semester || "Unspecified"),
      person.name+" ("+student+")",change,payload.marks && "Marks: "+payload.marks.join(", "),
      "Reason: "+payload.reason.trim(),"Confirm this change?"].filter(Boolean).join("\n");
    if(busy || !confirmAction(review))return;
    wait(true);
    try{
      await commitChange(url+"/corrections","POST",{studentId:student,expected:person.grade,...payload});
      notify({success:"Record updated and logged."});
      set(null);reload(n=>n+1);
    }catch(e){notify({error:e.message});}
    finally{wait(false);}
  }
  return <>
    {message && <p role={message.error?"alert":"status"} className={message.error?"text-red-700":"text-green-700"}>{message.error || message.success}</p>}
    {!records ? !message?.error && "Loading records..." : <fieldset disabled={busy} className="space-y-4">
      <select className={field} aria-label="Correction student" value={student} onChange={e=>{select(e.target.value);notify(null);}}>
        <option value="">Choose a student</option>
        {[...records.roster].sort((a,b)=>Number(students.has(b.id))-Number(students.has(a.id))).map(r=><option key={r.id} value={r.id}>{r.id} / {r.name}</option>)}
      </select>
      {person && <Editor key={student} person={person} apply={apply} policy={data.assessmentPolicy}
        attendance={records.attendance.filter(a=>a.id===student)}/>}
    </fieldset>}
  </>;
}
const gradeLabel=grade=>grade+" ("+gradePoints[grade].toFixed(2)+" points)";
function Editor({person,apply,attendance,policy}){
  const [reason,explain]=useState("");
  const [letter,setLetter]=useState("");
  const [date,choose]=useState(attendance[0]?.day || "");
  const [mark,change]=useState("");
  const weights=person.assessment?.weights || policy.weights;
  const [marks,edit]=useState(person.assessment?.marks || weights.map(()=>null));
  const current=attendance.find(a=>a.day===date)?.mark;
  const valid=marks.every((v,i)=>v===null ? weights[i]===0 : Number.isFinite(v)&&v>=0&&v<=weights[i]&&Number(v.toFixed(2))===v);
  const total=marks.reduce((sum,v)=>sum+Math.round(v*100),0)/100;
  const grade=valid && policy.thresholds.find(([min])=>total>=min)[1];
  const expected=person.grade;
  return <>
    <label className="grid gap-1">Correction reason
      <input className={field} required maxLength={500} value={reason} placeholder="Required for every change" onChange={e=>explain(e.target.value)}/>
    </label>
    <div className={panel}>
      <h4 className="font-semibold">Published grade &middot; {person.grade ? gradeLabel(person.grade) : "None"}</h4>
      {person.grade && !person.reason && !person.assessment && <div className="flex flex-wrap gap-3">
        <select className={field} aria-label="Corrected grade" value={letter} onChange={e=>setLetter(e.target.value)}>
          <option value="">Choose corrected grade</option>
          {Object.keys(gradePoints).map(g=><option key={g} value={g} disabled={g===expected}>{gradeLabel(g)}</option>)}
        </select>
        <button className={button} disabled={!reason.trim() || !letter} onClick={()=>apply({action:"grade",grade:letter,expected,reason})}>Correct published grade</button>
      </div>}
      {person.grade && (!person.reason ? <button className={button} disabled={!reason.trim()} onClick={()=>apply({action:"reopen",reason})}>Reopen grade</button> :
        <>
          <p>Reopened for {person.reason}. The published grade stays visible until you publish the correction.</p>
          <div className="flex flex-wrap gap-3">
            {["Quiz","Assignment","Attendance","Midterm","Final"].map((name,i)=><label key={name} className="grid gap-1 text-sm">{name} / {weights[i]}
              <input className={field+" w-24"} type="number" min="0" max={weights[i]} step="0.01" value={marks[i]??""}
                onChange={e=>edit(marks.with(i,e.target.value===""?null:e.target.valueAsNumber))}/></label>)}
          </div>
          <p>{valid ? total+" / 100 · "+gradeLabel(grade) : "Complete each weighted mark within its maximum using up to two decimal places."}</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={!reason.trim() || !valid}
              onClick={()=>apply({action:"correct",marks,weights,grade,expected,reason,previousMarks:person.assessment?.marks})}>Publish correction</button>
            <button className={field} disabled={!reason.trim()} onClick={()=>apply({action:"relock",reason})}>Relock without publishing</button>
          </div>
        </>)}
    </div>
    <div className={panel}>
      <h4 className="font-semibold">Recorded attendance</h4>
      {!attendance.length ? "No recorded sessions." : <div className="flex flex-wrap gap-2">
        <select className={field} aria-label="Recorded date" value={date} onChange={e=>choose(e.target.value)}>
          {attendance.map(r=><option key={r.day} value={r.day}>{r.day} / {r.mark}</option>)}
        </select>
        <select className={field} aria-label="New mark" value={mark} onChange={e=>change(e.target.value)}>
          <option value="">Choose a mark</option>{["Present","Absent","Late"].map(v=><option key={v}>{v}</option>)}
        </select>
        <button className={button} disabled={!reason.trim() || !mark || current===mark} onClick={()=>apply({action:"attendance",reason,date,mark,expected:current})}>Correct attendance</button>
      </div>}
    </div>
  </>;
}
