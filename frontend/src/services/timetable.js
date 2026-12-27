import { dayKeys } from "../../../shared/schedule.mjs";
import { weeklyRoutine, semesterName } from "./academicProgress.js";

export const names = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const colors = [
  ["#ecfeff","#0e7490"], ["#eff6ff","#1d4ed8"], ["#f5f3ff","#6d28d9"],
  ["#ecfdf5","#047857"], ["#fff7ed","#c2410c"], ["#fdf2f8","#be185d"]
];

export function clock(value) {
  const hour = Math.floor(value / 60);
  return String(hour % 12 || 12).padStart(2,"0") + ":" + String(value % 60).padStart(2,"0") + (hour % 24 < 12 ? " AM" : " PM");
}

export function scheduleTerms(sections, current, choice) {
  const terms = [...new Set([current,...sections.map(s=>semesterName(s.semester))].filter(Boolean))];
  const semester = terms.includes(choice) ? choice : terms[0] || current || "Unspecified";
  return {terms,semester,sections:sections.filter(s=>semesterName(s.semester)===semester &&
    (semester!==current || s.active!==false))};
}

export function timetable(sections) {
  const palette = new Map();
  const courses = sections.map(s=>{
    if (!palette.has(s.code)) palette.set(s.code,colors[palette.size % colors.length]);
    return {...s,color:palette.get(s.code),facultyName:s.facultyName || "Faculty TBA",room:s.room || "Room TBA"};
  });
  const routine = weeklyRoutine(courses);
  const sessions = routine.scheduled.filter(m=>m.end!==null);
  const incomplete = [...new Set([...routine.unscheduled,...routine.scheduled.filter(m=>m.end===null).map(m=>m.section)])];
  const days = dayKeys.map((key,i)=>{
    const entries = sessions.filter(m=>m.day===key);
    const ends = [];
    for (const entry of entries) {
      const free = ends.findIndex(end=>end<=entry.start);
      entry.lane = free<0 ? ends.length : free;
      ends[entry.lane] = entry.end;
    }
    return {key,name:names[i],entries,lanes:Math.max(1,ends.length)};
  }).filter((d,i)=>i<5 || d.entries.length);
  // Fit the actual teaching day, including early meetings and evening labs.
  const start = sessions.length ? Math.floor(Math.min(...sessions.map(m=>m.start))/60)*60 : 0;
  const end = sessions.length ? Math.ceil(Math.max(...sessions.map(m=>m.end))/60)*60 : 0;
  return {days,start,end,sessions,incomplete,courses:palette.size,sections:sections.length,
    hours:Number((sessions.reduce((n,m)=>n+m.end-m.start,0)/60).toFixed(2))};
}
