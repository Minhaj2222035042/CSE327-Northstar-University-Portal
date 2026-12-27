const { requireCondition, text } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { sectionForUpdate, activeRoster } = require("../repositories/sections");
const { portalSchema } = require("../portalSchema");
const { audit } = require("../activity");
const { gradePoints } = require("../academicSummary");
const { score, policy } = require("../assessment");
const { allowedMarks } = require("./roster");
const { saveAssessment, correctGrade, gradeValue } = require("./grades");
const store = require("../repositories/corrections");

// All correction paths lock the same section row as ordinary faculty writes.
async function correctRecord(connection, command) {
  authorize(command.user,"Admin");
  const section=await sectionForUpdate(connection,text(command.params.sectionId,40,"section ID"));
  const id=section.section_id;
  const {action,studentId,date,mark,weights,marks}=command.body || {};
  const student=text(studentId,20,"student ID");
  const schema=await portalSchema(connection);
  const roster=await activeRoster(connection,id,schema.enrollmentDrops);
  requireCondition(roster.some(r=>r.student_id===student),"Student is not on this roster.",404);
  const event={sectionId:id,id:student,semester:section.semester,course:section.course_code};
  const reason=text(command.body.reason,500,"correction reason");
  const stale="This record changed. Reload the section and review it again.";
  if(action==="attendance"){
    requireCondition(typeof date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(date),"Choose a session date.");
    requireCondition(allowedMarks.has(mark),"Choose a valid attendance mark.");
    const [record]=await store.lockMark(connection, [id,student,text(date,10,"session date")]);
    requireCondition(record,"Only existing attendance marks can be corrected.",404);
    requireCondition(command.body.expected===record.attendance_status,stale,409);
    requireCondition(record.attendance_status!==mark,"Select a different mark.");
    await store.correctMark(connection, [mark,record.mark_id]);
    await audit(connection,command.user,{...event,action:"Attendance corrected",type:"Attendance",note:date,reason,
      previousValue:{status:record.attendance_status},newValue:{status:mark}});
    return;
  }
  requireCondition(schema.corrections && schema.assessments,"Import database/academic_corrections.sql into the portal database.",409);
  const [final]=await store.lockGrade(connection, [id,student]);
  requireCondition(final,"Published grade not found.",404);
  event.semester=final.semester || section.semester;
  if(action==="grade" || action==="correct" || command.body.expected!==undefined){
    requireCondition(command.body.expected===final.grade,stale,409);
  }
  let prior;
  if(action==="grade" || action==="correct"){
    const [draft]=await store.lockDraft(connection, [id,student]);
    prior=typeof draft?.assessment==="string"?JSON.parse(draft.assessment):draft?.assessment;
  }
  if(action==="grade"){
    const grade=command.body.grade;
    requireCondition(typeof grade==="string" && Object.hasOwn(gradePoints,grade) && grade!==final.grade,"Choose a different valid grade.");
    requireCondition(!prior && !final.reopen_reason,"Use the assessment workflow for this grade.",409);
    await store.updateLetter(connection, [grade,id,student]);
    await audit(connection,command.user,{...event,action:"Published grade corrected",type:"Grade",reason,
      previousValue:gradeValue(final.grade),newValue:gradeValue(grade)});
    return;
  }
  if(action==="correct"){
    requireCondition(final.reopen_reason,"Reopen this grade before correcting it.",409);
    const result=score(weights,marks,true);
    requireCondition(result.grade===command.body.grade && JSON.stringify(prior?.marks ?? null)===JSON.stringify(command.body.previousMarks ?? null),stale,409);
    requireCondition(JSON.stringify(weights)===JSON.stringify(prior?.weights || policy.weights),"Use the recorded assessment weights.",409);
    await saveAssessment(connection,id,student,result,true);
    await correctGrade(connection,command.user,id,student,{...final,reopen_reason:reason},result,event.semester,event.course,prior);
    return;
  }
  const open=action==="reopen";
  requireCondition(open || action==="relock","Choose a valid correction action.");
  requireCondition(open===!final.reopen_reason,"This result changed. Refresh and try again.",409);
  await store.setGradeLock(connection, [open?reason:null,open?command.user.id:null,id,student]);
  await audit(connection,command.user,{...event,type:"Grade",action:open?"Grade reopened":"Grade relocked",reason,
    previousValue:{grade:final.grade}});
}

module.exports = { correctRecord };
