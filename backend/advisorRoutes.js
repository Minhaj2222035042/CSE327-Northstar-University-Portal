const { audit } = require("./activity");
const router = require("express").Router();
const { requireSession } = require("./middleware/session");
const db = require("./config/db");
const { records, target, classify, advice } = require("./advisor");
const gemini = require("./gemini");

const counts = new Map();
let minute = 0;
router.use(requireSession, (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.user.role !== "Student") return res.status(403).json({ success: false, message: "Students only." });
  const window = Math.floor(Date.now() / 60000);
  if (minute !== window) {
    counts.clear();
    minute = window;
  }
  const key = req.user.id + ":" + (["/analysis", "/target-cgpa"].includes(req.path) ? "local" : "generate");
  const count = (counts.get(key) || 0) + 1;
  counts.set(key, count);
  if (count > (key.endsWith(":local") ? 60 : 10))
    return res.status(429).json({ success: false, message: "Please try again in a minute." });
  next();
});

router.get("/analysis", async (req, res) => {
  const { cgpa, previousGpa, trend, tips } = await records(db, req.user.id);
  res.json({ success: true, cgpa, previousGpa, trend, summary: tips.grades });
});

router.post("/target-cgpa", async (req, res) => {
  const result = target(await records(db, req.user.id), req.body?.target, req.body?.credits);
  await audit(db,req.user,{action:"AI Academic Advisor used",type:"Advisor"});
  res.json({ success: true, ...result });
});

router.post(["/suggestions", "/study-plan", "/chat"], async (req, res) => {
  const message = req.body?.message;
  const chat = req.path.startsWith("/chat");
  if (chat && (typeof message !== "string" || !message.trim() || message.length > 500))
    return res.status(400).json({ success: false, message: "Ask a question of up to 500 characters." });
  const topic = chat ? classify(message) : req.path.startsWith("/study-plan") ? "plan" : "suggestions";
  const local = advice(await records(db, req.user.id), topic);
  const ai = await gemini.strategy(topic);
  await audit(db,req.user,{action:topic === "plan" && !chat ? "Study plan generated" : "AI Academic Advisor used",type:"Advisor"});
  res.json({ success: true, local, ai, source: ai ? "hybrid" : "rule-based" });
});

module.exports = router;
