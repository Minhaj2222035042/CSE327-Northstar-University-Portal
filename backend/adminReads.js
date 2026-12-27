const router = require("express").Router();
const { requireSession } = require("./middleware/session");
const db = require("./config/db");
const reports = require("./services/reports");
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

for (const kind of ["attendance","result"]) {
  read("/students/:id/"+kind+"-summary", req=>reports.studentSummary(db,req.params.id,kind,req.query.semester));
}
read("/activities/summary",async()=>({counts:await activitySummary(db),options:await options(db)}));
read("/activities/:id",async req=>{
  if (!/^[1-9]\d{0,19}$/.test(req.params.id)) return null;
  const activity = await activities(db,{},req.params.id);
  return activity && {activity};
});
read("/activities",req=>activities(db,req.query));

read("/dashboard",()=>reports.dashboard(db));
for (const [directory,role] of [["students","Student"],["faculty","Faculty"]]) {
  read("/"+directory,async()=>({[directory]:await reports.profiles(db,role)}));
  read("/"+directory+"/:id/overview",req=>reports.overview(db,role,req.params.id));
}
read("/sections/:id/records",req=>reports.sectionRecords(db,req.params.id));
module.exports = router;
