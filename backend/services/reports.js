const store = require("../repositories/reports");
const {loadPortal} = require("../portalData");
const {summary} = require("../studentSummaries");
const {portalSchema,currentTerm} = require("../portalSchema");
const {activities} = require("../activity");

async function studentSummary(db,id,kind,semester) {
  const [student] = await store.findStudent(db,id);
  if (!student) return null;
  return {rows:await summary(db,student.id,kind,kind==="attendance" ? semester : undefined)};
}

async function dashboard(db) {
  const schema = await portalSchema(db);
  const term = await currentTerm(db,schema);
  const counts = await store.dashboardCounts(db,schema);
  const recent = {};
  for (const role of ["Student","Faculty","Admin"]) recent[role]=(await activities(db,{role},null,true)).rows.slice(0,5);
  return {counts:Object.fromEntries(Object.entries(counts).map(([key,n])=>[key,Number(n)])),term,recent};
}

async function overview(db,role,personId){
  const [profile] = await store.profiles(db,role,personId);
  if (!profile) return null;
  const {id} = profile;
  // Reuse row-scoped queries without creating a session for the selected profile.
  const data = await loadPortal(db,{role,id});
  const term = data.currentTerm;
  const sessions = new Map();
  for (const row of data.attendance) sessions.set(row.sectionId,(sessions.get(row.sectionId)||0)+1);
  const published = new Map(data.publishedGrades.map(g=>[g.sectionId,Object.keys(g.grades).length]));
  const sections = data.sections.map(s=>({
    id:s.id,code:s.code,title:s.title,section:s.section,semester:s.semester,room:s.room,schedule:s.schedule,
    current:s.active && (!s.semester || s.semester===term?.semester),
    sessions:sessions.get(s.id) || 0,
    published:published.get(s.id) || 0,
    enrolled:s.enrolled,
  }));
  if (role === "Faculty") {
    const materials=await store.facultyMaterials(db,id);
    return {profile,term,sections,materials};
  }
  const results=await summary(db,id,"result");
  const attendance=await summary(db,id,"attendance");
  const payments=data.studentPayments.map(({id,status,date,amount})=>({id,status,date,amount}));
  const grades=data.publishedGrades.map(g=>({sectionId:g.sectionId,semester:g.semester,grade:g.grades[id]}));
  return {profile,term,sections,attendance,results,payments,grades,academic:data.academicSummaries[0]};
}

async function sectionRecords(db,id) {
  const schema=await portalSchema(db);
  if (!schema.corrections || !schema.assessments)
    throw Object.assign(new Error("Import database/academic_corrections.sql into the portal database."), {status:409});
  const {roster,attendance}=await store.sectionRecords(db,id,schema);
  return {roster:roster.map(r=>({...r,assessment:typeof r.assessment==="string"?JSON.parse(r.assessment):r.assessment})),attendance};
}

module.exports = {studentSummary,dashboard,overview,sectionRecords,profiles:store.profiles};
