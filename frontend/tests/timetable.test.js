import {test,expect} from "vitest";
import {timetable,scheduleTerms} from "../src/services/timetable.js";
import {schedulePdf,scheduleCsv} from "../src/services/scheduleExport.js";

const base={id:"C1",code:"CSC101",section:"01",title:"Data Systems",semester:"Fall 2026",room:"NAC401",facultyName:"Teacher",schedule:"ST 02:40 PM - 04:10 PM"};
test("weekly grid counts complete meetings, allocates overlap lanes and keeps undated sections separate",()=>{
  const rows=[base,{...base,id:"C2",schedule:"Sun 15:00-16:00; F 07:15-08:00; RA 19:00-20:00"},
    {...base,id:"C3",schedule:"MW 10:00 AM"},{...base,id:"C4",schedule:"TBA"},
    {...base,id:"C5",semester:null},{...base,id:"C6",active:false,semester:"Spring 2026"}];
  const model=timetable(scheduleTerms(rows,"Fall 2026","").sections);
  expect(model).toMatchObject({courses:1,sections:4,hours:6.75,start:420,end:1200});
  expect(model.sessions).toHaveLength(6);
  expect(model.incomplete).toHaveLength(2);
  expect(model.days).toHaveLength(7);
  expect(model.days[0].entries.map(m=>m.lane)).toEqual([0,1]);
  expect(scheduleTerms(rows,"Fall 2026","Spring 2026").sections).toEqual([rows[5]]);
  expect(timetable([]).sessions).toHaveLength(0);
});

test("landscape PDF repeats the selected identity and paginates collisions, CSV includes each meeting",async()=>{
  const model={...timetable(Array.from({length:12},(_,i)=>({...base,id:String(i),code:"TEST"+i}))),
    person:{name:"Portal Student",id:"S007"},semester:base.semester};
  const pdf=await schedulePdf(model);
  expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
  expect(pdf.internal.pageSize.width).toBeGreaterThan(pdf.internal.pageSize.height);
  const content=pdf.output();
  for(const field of ["Portal Student","S007","Fall 2026","TEST11","Data Systems","Teacher","NAC401","02:40 PM","04:10 PM","Sunday","Tuesday"])
    expect(content).toContain(field);
  expect(scheduleCsv(model).split("\r\n")).toHaveLength(25);
});

test("faculty PDF identifies the instructor and preserves an incomplete meeting without guessing a time",async()=>{
  const model={...timetable([{...base,enrolled:19,schedule:"Mon 09:00"}]),
    person:{name:"Faculty Member",id:"F007"},faculty:true,semester:base.semester};
  const pdf=(await schedulePdf(model)).output();
  for(const field of ["Faculty ID F007","Faculty Member","Incomplete","Mon 09:00","19 enrolled"])
    expect(pdf).toContain(field);
  expect(model.hours).toBe(0);
});
