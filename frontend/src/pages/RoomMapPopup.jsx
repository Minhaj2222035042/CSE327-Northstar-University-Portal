import { PortalContext } from "../context/portalContext.js";
import { useContext, useState } from "react";
import { campusBuildings, displayFloor, getVerifiedRoomPlan } from "../services/roomMap.js";

const planGrid = {
  NAC: "col-span-2 row-start-1",
  ADMIN: "col-start-1 row-start-2",
  SAC: "col-start-1 row-start-3",
  LIB: "col-start-2 row-start-3",
};

function CampusOverview({ section, location }) {
  return <div className="space-y-2">
    <div className="grid grid-cols-2 grid-rows-[minmax(80px,auto)_minmax(64px,auto)_minmax(80px,auto)] gap-2 rounded-xl border border-slate-200 bg-emerald-50 p-3"
      role="img" aria-label={location.building ? "Campus schematic: "+location.buildingName+" highlighted for "+(section.room||"the classroom") : "Campus schematic; destination building is not recorded"}>
      {campusBuildings.map(b=>{
        const active=location.building===b.id;
        return <div key={b.id} className={planGrid[b.id]+" relative flex flex-col justify-center rounded-lg border-2 p-2 text-center text-white shadow-sm "+(active?"border-amber-300 ring-2 ring-amber-500":"border-transparent opacity-70")}
          style={{backgroundColor:b.color}}>
          <span className="text-lg font-extrabold tracking-wide">{b.id}</span>
          <span className="text-xs leading-snug">{b.name}</span>
          {active && <span className="mx-auto mt-1 max-w-full break-words rounded-md bg-white px-2 py-1 text-xs font-bold text-slate-900">Destination · {section.room || "Room TBA"}</span>}
        </div>;
      })}
      <div className="col-start-2 row-start-2 flex flex-col justify-center text-center px-1 text-xs text-emerald-900">
        <strong>Campus common area</strong><span className="text-[11px]">Schematic</span>
      </div>
    </div>
    <p className="text-xs leading-relaxed text-slate-600">
      {location.building ? "Highlighted building contains the destination. Exact room position is not mapped." : "Destination building could not be identified from the room record."}
      {" "}Illustrative campus diagram, not a surveyed floor plan.
    </p>
  </div>;
}

function FloorMap({ plan, location, section }) {
  const [failed,setFailed]=useState(false);
  if (failed) return <CampusOverview section={section} location={location}/>;
  return <div className="space-y-2">
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <img src={plan.image} alt={location.buildingName+" "+displayFloor(location.floor)+" floor plan"} className="block w-full h-auto" onError={()=>setFailed(true)}/>
      <span className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-cyan-800 px-2 py-1 text-xs font-bold text-white shadow-lg" style={{left:plan.x+"%",top:plan.y+"%"}}>{section.room}</span>
    </div>
    <p className="text-xs text-slate-600">Verified room position · {plan.source}</p>
  </div>;
}

export default function RoomMapPopup({ section, location }) {
  const portal = useContext(PortalContext);
  const faculty = section.facultyName || section.faculty ||
    portal?.data?.faculty?.find(person => person.id === section.facultyId)?.name;
  const record = section.classroom || {};
  const plan = getVerifiedRoomPlan(section,location);
  const details = [
    ["Course", [section.code,section.title].filter(Boolean).join(" · ")],
    ["Section",section.section],
    ["Faculty",faculty],
    ["Schedule",section.schedule || section.time],
  ];
  const steps = Array.isArray(record.steps) ? record.steps.filter(step => typeof step === "string" && step.trim()) : [];
  const access = [["Landmarks",record.landmarks],["Elevator",record.elevator],["Stairs",record.stairs],["Accessibility",record.accessibility],["Walking time",record.walkingTime]]
    .filter(([,value])=>value);
  return <div className="space-y-4">
    <p className="text-sm text-slate-600">{location.buildingName} · {displayFloor(location.floor)}</p>
    <div className="grid gap-2 grid-cols-2">
      <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3"><span className="text-xs text-cyan-900">Building</span><p className="font-bold text-cyan-950">{location.building || location.buildingName}</p><p className="text-xs text-slate-600">{location.buildingEvidence}</p></div>
      <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3"><span className="text-xs text-cyan-900">Floor</span><p className="font-bold text-cyan-950">{displayFloor(location.floor)}</p><p className="text-xs text-slate-600">{location.floorEvidence}</p></div>
    </div>
    {plan ? <FloorMap key={plan.image+section.room} plan={plan} location={location} section={section}/> : <CampusOverview location={location} section={section}/>}
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border border-slate-200 p-3 text-sm">
      {details.map(([label,value])=><div key={label} className="contents"><dt className="font-semibold text-slate-700">{label}</dt><dd className="min-w-0 break-words text-slate-900">{value === null || value === undefined || value === "" ? "TBA" : value}</dd></div>)}
      {section.roomChangedAt && <><dt className="font-semibold text-slate-700">Room updated</dt><dd>{String(section.roomChangedAt).slice(0,10)}</dd></>}
    </dl>
    {record.description && <p className="rounded-lg bg-slate-50 p-3 text-sm"><strong>Location:</strong> {record.description}</p>}
    {record.start?.trim() && steps.length > 0 && <div className="space-y-2">
      <h3 className="font-bold text-slate-900">Walking directions</h3>
      <p className="text-sm text-slate-600">From {record.start}</p>
      <ol className="list-decimal space-y-1 pl-5 text-sm">{steps.map((step,i)=><li key={i}>{step}</li>)}</ol>
    </div>}
    {access.length>0 && <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">{access.map(([label,value])=><div key={label}><dt className="inline font-semibold">{label}: </dt><dd className="inline">{value}</dd></div>)}</dl>}
  </div>;
}
