import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "@playwright/test";
import {createServer} from "vite";

const server=await createServer({server:{host:"127.0.0.1",port:5192,strictPort:true}});
await server.listen();
let browser;
try{
  browser=await chromium.launch(process.env.TIMETABLE_BROWSER?{executablePath:process.env.TIMETABLE_BROWSER}:{});
  const page=await browser.newPage({viewport:{width:1440,height:950}});
  page.setDefaultTimeout(7000);
  page.on("pageerror",error=>console.error(error.message));
  const user={role:"Student",id:"S01",name:"Browser Student"};
  const section={id:"one",code:"MAT101",title:"Calculus",semester:"Fall 2026",section:"01",facultyId:"F01",room:"NAC401",active:true,schedule:"ST 02:40 PM - 04:10 PM"};
  const sections=[section,{...section,id:"two",code:"MAT102",schedule:"Sun 15:00-16:30"},
    {...section,id:"old",code:"ENG103",active:false,schedule:"RA 11:20 AM - 12:50 PM",semester:"Summer 2026"}];
  const data={version:2,students:[user],currentTerm:{semester:section.semester},faculty:[{id:"F01",name:"Test Instructor"}],
    enrollments:sections.map(s=>({sectionId:s.id,studentId:user.id})),sections,attendance:[],publishedGrades:[],courses:[]};
  await page.route("**/api/**",route=>route.fulfill({json:{success:true,user,data,rows:[]}}));
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole("button",{name:"Class Schedule"}).click();
  const grid=page.getByLabel("Weekly class grid");
  await grid.waitFor();
  for(const width of [1440,1100,768,390]){
    await page.setViewportSize({width,height:900});
    const {body,inside,overlap}=await grid.evaluate(el=>{
      const [a,b]=[...el.querySelectorAll("article")].map(card=>card.getBoundingClientRect());
      return {body:document.documentElement.scrollWidth,inside:el.scrollWidth>el.clientWidth,overlap:a.right>b.left};
    });
    assert.ok(body<=width,"Page overflow at "+width+" actual "+body);
    if(width<900) assert.ok(inside);
    assert.ok(!overlap);
  }
  await grid.getByText("View Room Map").first().click();
  const dialog=page.getByRole("dialog",{name:"Room map"});
  await dialog.waitFor();
  await dialog.getByRole("button",{name:"Close",exact:true}).click();
  await page.getByLabel("Select semester").getByText("Summer 2026").click();
  for(const type of ["PDF","CSV"]){
    const [download]=await Promise.all([page.waitForEvent("download"),page.getByText("Download "+type).click()]);
    const text=await readFile(await download.path(),"latin1");
    assert.ok(download.suggestedFilename().includes("S01-Summer_2026"));
    assert.ok(text.includes("ENG103") && !text.includes("MAT101") && text.includes("Saturday"));
    if(type==="PDF") assert.ok(text.startsWith("%PDF"));
  }
  const [preview]=await Promise.all([page.waitForEvent("popup"),page.getByText("Print Schedule").click()]);
  await preview.waitForURL(/^blob:/,{waitUntil:"commit"});
  await preview.close();
  console.log("Passed four viewport sizes, overlap, map dialog, archived semester PDF, CSV and print preview.");
} finally {
  await browser?.close();
  await server.close();
}
