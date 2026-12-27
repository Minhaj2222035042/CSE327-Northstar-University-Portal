const { requireCondition } = require("../validators/input");
const { audit } = require("../activity");
const { gradePoints } = require("../academicSummary");
const { score } = require("../assessment");
const { facultyRoster } = require("./roster");
const store = require("../repositories/grades");

async function saveGrades(connection, command) {
  const { section, id, students, term, schema } = await facultyRoster(connection, command);
  const { publish, submit = false, marks, weights } = command.body;
  requireCondition(typeof publish === "boolean" && typeof submit === "boolean", "Choose a valid grade action.");
  requireCondition(schema.assessments && schema.corrections, "Apply the academic workflow database update.",409);
  const published = await store.lockedGrades(connection, [id]);
  const finals = new Map(published.map(r=>[r.student_id,r]));
  const editable = new Set(students.filter(student=>!finals.has(student) || finals.get(student).reopen_reason));
  requireCondition(editable.size,"All grades are published. An administrator must reopen a specific result.",409);
  requireCondition(marks && typeof marks==="object" && !Array.isArray(marks) && Object.keys(marks).length,
    "Select at least one student and enter assessment marks.");
  const entries = Object.entries(marks);
  for (const [student] of entries) {
    requireCondition(students.includes(student),"Student is not on this roster.",400);
    requireCondition(editable.has(student),"A selected grade is locked. Refresh the roster.",409);
  }
  const before = await store.drafts(connection, [id]);
  const drafts = new Map(before.map(row=>[row.student_id,row]));
  const previous = {}, updated = {};
  for (const [student,values] of entries) {
    const result = score(weights,values,publish || submit);
    const final = finals.get(student);
    const prior = drafts.get(student);
    previous[student] = prior?.grade;
    updated[student] = result;
    await saveAssessment(connection,id,student,result,submit || publish);
    if (publish && final) {
      await correctGrade(connection,command.user,id,student,final,result,section.semester || term.semester,section.course_code);
    } else if (publish) {
      await store.publishGrade(connection, [id,student,result.grade,section.semester || term.semester]);
    }
  }
  if (!publish || entries.some(([student])=>!finals.has(student))) {
    await audit(connection,command.user,{action:publish?"Grades published":submit?"Grades submitted":"Grade draft saved",
      type:"Section",id,sectionId:id,previousValue:previous,newValue:updated,semester:term.semester});
  }
  return {count:entries.length};
}

async function saveAssessment(connection,id,student,result,submitted) {
  await store.saveAssessment(connection, [id,student,result.grade,JSON.stringify(result),submitted]);
}

async function correctGrade(connection,user,id,student,final,result,semester,course,prior) {
  const change = await store.correctGrade(connection, [result.grade,id,student]);
  requireCondition(change.affectedRows===1,"Reopen this grade before correcting it.",409);
  await audit(connection,user,{action:"Published grade corrected",type:"Grade",sectionId:id,id:student,semester,
    course,previousValue:gradeValue(final.grade,prior),newValue:gradeValue(result.grade,result),reason:final.reopen_reason});
}

const gradeValue = (grade,assessment) => ({grade, points:gradePoints[grade],total:assessment?.total,marks:assessment?.marks});

module.exports = { saveGrades, saveAssessment, correctGrade, gradeValue };
