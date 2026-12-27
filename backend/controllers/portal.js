const db = require("../config/db");
const rooms = require("../classrooms");
const {requireCondition,text} = require("../validators/input");
const {authorize} = require("../middleware/authorize");
const {loadPortal} = require("../portalData");
const {portalSchema} = require("../portalSchema");
const {transaction} = require("../repositories/transaction");
const {audit} = require("../activity");
const store = require("../repositories/catalog");
const {summary} = require("../studentSummaries");

async function listSections(req, res) {
  requireCondition(req.user.role !== "Student", "Permission denied.", 403);
  const schema = await portalSchema(db);
  const sections = await store.listSections(db, schema);
  res.json({ success: true, sections: sections.map(section => ({
    ...section, enrolled_count: Number(section.enrolled_count),
    available_seats: Math.max(0, section.capacity - Number(section.enrolled_count)),
  })) });
}


async function snapshot(req, res) {
  res.set("Cache-Control", "no-store");
  const workspace = req.user.role==="Admin" && req.query.workspace==="1" ? {
    student:text(req.query.student || "",20,"student ID",true),
    faculty:text(req.query.faculty || "",20,"faculty ID",true),
  } : null;
  const data = await transaction(connection => loadPortal(connection, req.user,workspace), true);
  res.json({ success: true, data });
}

async function saveRoom(req, res) {
  authorize(req.user, "Admin");
  rooms.save(text(req.body?.room, 50, "room"), req.body);
  await audit(db,req.user,{action:"Classroom directions updated",type:"Room",id:req.body.room});
  res.json({ success: true });
}

const views = new Map([
  ["Attendance","Attendance viewed"],["Grade Sheet","Published results viewed"],
  ["Semester History","Semester history viewed"],["Class Schedule","Class routine viewed"],
]);
async function recordView(req, res) {
  requireCondition(req.user.role === "Student","Student access required.",403);
  const action = views.get(req.body?.page);
  requireCondition(action,"Invalid academic page.");
  await audit(db,req.user,{action,type:"Student"});
  res.json({success:true});
}


function studentSummary(kind) {
  return async (req, res) => {
    requireCondition(req.user.role === "Student", "Student access required.", 403);
    const rows = await summary(db,req.user.id,kind,req.query.semester);
    res.set("Cache-Control","no-store").json({success:true,rows});
  };
}

module.exports = { listSections, snapshot, saveRoom, recordView, studentSummary };
