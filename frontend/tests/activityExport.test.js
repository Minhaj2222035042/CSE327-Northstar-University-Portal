import {test,expect} from "vitest";
import {jsPDF} from "jspdf";
import {activityPdf,csv,localTime} from "../src/services/activityExport";
const row={timestamp:"2026-09-01T19:15:00Z",actorRole:"Faculty",actorName:"=QA",actorId:"F1",
  action:"Attendance submitted",sectionNumber:"4",course:"QA101",note:'First, "lecture"',status:"Successful"};

test("activity CSV quotes fields and protects spreadsheet formulas",()=>{
  expect(localTime(row.timestamp)).toContain("02/09/2026");
  const text=csv([row]);
  expect(text).toContain('"\'=QA"');
  expect(text).toContain('"First, ""lecture"""');
  expect(text).toContain("01:15:00");
});
test("activity PDF includes filtered records and paginates",()=>{
  const pdf=activityPdf(jsPDF,Array.from({length:50},(_,i)=>({...row,actorId:"FACULTY-"+i})));
  expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
  const output=pdf.output();
  expect(output.startsWith("%PDF")).toBe(true);
  expect(output).toContain("FACULTY-49");
  expect(output).not.toContain("Admin login");
});
