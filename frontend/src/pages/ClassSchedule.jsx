import {useState} from "react";
import {usePortal} from "../context/usePortal";
import {getEnrolledSections,getStudentProfile} from "../services/portalSelectors";
import {semesterName} from "../services/academicProgress";
import {scheduleTerms} from "../services/timetable";
import SemesterSelector from "./SemesterSelector";
import WeeklyTimetable from "./WeeklyTimetable";

export default function ClassSchedule(){
  const {data,role,actor,selectedStudentId}=usePortal();
  const [choice,select]=useState("");
  const id=role==="Admin"?selectedStudentId:actor.id;
  const person=getStudentProfile(data,id);
  if(!person) return <p>No student selected.</p>;
  const faculty=new Map(data.faculty.map(f=>[f.id,f.name]));
  const enrolled=getEnrolledSections(data,id).map(s=>({...s,facultyName:s.facultyName || faculty.get(s.facultyId)}));
  const recorded=data.currentTerm?.semester || import.meta.env.VITE_CURRENT_SEMESTER;
  const current=recorded && semesterName(recorded);
  const {terms,semester,sections}=scheduleTerms(enrolled,current,choice);
  return <div className="min-w-0 space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-slate-950 to-cyan-900 p-7 text-white">
      <p className="text-sm text-cyan-300">Academic Timetable</p>
      <h2 className="mt-2 text-3xl font-bold">Class Schedule</h2>
    </header>
    <SemesterSelector semesters={terms} value={semester} current={current} onChange={select}/>
    <WeeklyTimetable key={semester} sections={sections} semester={semester} person={person}/>
  </div>;
}
