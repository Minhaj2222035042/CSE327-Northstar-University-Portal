const { requireCondition, text } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { audit } = require("../activity");
const store = require("../repositories/semesters");

async function createSemester(conn, command) {
  authorize(command.user,"Admin");
  const {semester,code,start,end} = command.body || {};
  const name = text(semester,40,"semester");
  const valid = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  requireCondition(typeof code === "string" && /^[A-Za-z0-9]{3}$/.test(code) && valid(start) && valid(end) && start<end,
    "Use a three-character code and valid start and end dates.");
  const [last] = await store.lastTerm(conn);
  requireCondition(!last || start>last.end_date,"The semester must start after the last recorded semester.",409);
  // Bind undated active sections before the legacy current-term fallback moves forward.
  if (last?.term_status==="Current") {
    await store.bindUndatedSections(conn, [last.semester]);
  }
  await store.completeTerms(conn);
  await store.activateTerm(conn, [Number(last?.term_order || 0)+1,code,name,start,end]);
  await audit(conn,command.user,{action:"Semester created",type:"Semester",id:name,semester:name});
  await audit(conn,command.user,{action:"Semester activated",type:"Semester",id:name,semester:name,
    previousValue:last?.semester,newValue:name});
}

module.exports = { createSemester };
