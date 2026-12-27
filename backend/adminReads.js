const router = require("express").Router();
const { requireSession } = require("./authRoutes");
const db = require("./config/db");
const { query, loadPortal } = require("./portalData");
const { summary } = require("./studentSummaries");
const { portalSchema, currentTerm } = require("./portalSchema");
const { activities, activitySummary, options } = require("./activity");

function read(path, handler) {
  router.get(path, requireSession, async (req,res) => {
    res.set("Cache-Control","private, no-store");
    if (req.user.role !== "Admin") return res.status(403).json({success:false,message:"Admin access required."});
    const data = await handler(req);
    if (!data) return res.status(404).json({success:false,message:"Record not found."});
    res.json({success:true,...data});
  });
}
for (const kind of ["attendance", "result"]) {
  read("/students/:id/" + kind + "-summary", async req => {
    const [student] = await query(db, "SELECT student_id AS id FROM students WHERE student_id=?", [req.params.id]);
    if (!student) return null;
    const semester = kind === "attendance" ? req.query.semester : undefined;
    return { rows: await summary(db, student.id, kind, semester) };
  });
}

read("/activities/summary",async()=>({counts:await activitySummary(db),options:await options(db)}));
read("/activities/:id",async req=>{
  if (!/^[1-9]\d{0,19}$/.test(req.params.id)) return null;
  const activity = await activities(db,{},req.params.id);
  return activity && {activity};
});
read("/activities",req=>activities(db,req.query));

read("/dashboard",async()=>{
  const schema = await portalSchema(db);
  const term = await currentTerm(db,schema);
  const [counts] = await query(db,`SELECT
    (SELECT COUNT(*) FROM students) students,(SELECT COUNT(*) FROM faculty) faculty,
    (SELECT COUNT(*) FROM courses) courses,(SELECT COUNT(*) FROM sections WHERE is_active=1) sections,
    (SELECT COUNT(*) FROM enrollments e JOIN sections s USING(section_id)
      WHERE s.is_active=1 ${schema.enrollmentDrops?"AND e.dropped_at IS NULL":""}) enrollments,
    (SELECT COUNT(*) FROM student_payments WHERE payment_status='Pending') pending,
    (SELECT COUNT(*) FROM published_grades) results`);
  const recent = {};
  for (const role of ["Student","Faculty","Admin"]) recent[role]=(await activities(db,{role},null,true)).rows.slice(0,5);
  return {counts:Object.fromEntries(Object.entries(counts).map(([key,n])=>[key,Number(n)])),term,recent};
});

for (const [directory,role,key] of [["students","Student","student_id"],["faculty","Faculty","faculty_id"]]) {
  const list = `SELECT p.${key} id,p.full_name name,p.department,p.email,p.phone,u.is_active accountActive
    FROM ${directory} p LEFT JOIN portal_users u ON CONVERT(u.user_id USING utf8mb4) COLLATE utf8mb4_unicode_ci=CONVERT(p.${key} USING utf8mb4) COLLATE utf8mb4_unicode_ci AND u.role=?`;
  read("/"+directory,async()=>({[directory]:await query(db,list+" ORDER BY p.full_name",[role])}));
  read("/"+directory+"/:id/overview",async req=>{
    const [profile] = await query(db,list+` WHERE p.${key}=?`,[role,req.params.id]);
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
      const materials=await query(db,`SELECT m.material_id id,m.title,m.file_type mime,m.original_file_name filename,
        s.course_code code,s.section_number section,s.semester FROM study_materials m JOIN sections s USING(section_id)
        WHERE m.faculty_id=? ORDER BY m.uploaded_at DESC`,[id]);
      return {profile,term,sections,materials};
    }
    const results=await summary(db,id,"result");
    const attendance=await summary(db,id,"attendance");
    const payments=data.studentPayments.map(({id,status,date,amount})=>({id,status,date,amount}));
    const grades=data.publishedGrades.map(g=>({sectionId:g.sectionId,semester:g.semester,grade:g.grades[id]}));
    return {profile,term,sections,attendance,results,payments,grades,academic:data.academicSummaries[0]};
  });
}
read("/sections/:id/records",async req=>{
  const schema=await portalSchema(db);
  if (!schema.corrections || !schema.assessments)
    throw Object.assign(new Error("Import database/academic_corrections.sql into the portal database."), {status:409});
  const roster=await query(db,`SELECT e.student_id id, st.full_name name,g.grade,g.reopen_reason reason,d.assessment
    FROM enrollments e JOIN students st USING(student_id)
    LEFT JOIN published_grades g USING(section_id,student_id)
    LEFT JOIN draft_grades d USING(section_id,student_id)
    WHERE e.section_id=? ${schema.enrollmentDrops?"AND e.dropped_at IS NULL":""} ORDER BY e.student_id`,[req.params.id]);
  const attendance=await query(db,`SELECT a.session_date day,m.student_id id,m.attendance_status mark
    FROM attendance_sessions a JOIN attendance_marks m USING(attendance_id)
    WHERE a.section_id=? ORDER BY a.session_date DESC`,[req.params.id]);
  return {roster:roster.map(r=>({...r,assessment:typeof r.assessment==="string"?JSON.parse(r.assessment):r.assessment})),attendance};
});
module.exports = router;
