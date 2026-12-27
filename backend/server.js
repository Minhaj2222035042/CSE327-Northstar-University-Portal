const {logFailure} = require("./middleware/errors");
const express = require("express");
const cors = require("cors");
const db = require("./config/db");
const { host, port, frontendOrigin, testing } = require("./config/env");
const authRoutes = require("./authRoutes");

const app = express();
app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(express.json());
app.use("/api", (req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.get("origin") && req.get("origin") !== frontendOrigin) {
    return res.status(403).json({ success: false, message: "Request origin is not allowed." });
  }
  next();
});

app.get("/", (req, res) => {
  res.json({ success: true, message: "Northstar University Portal backend is running." });
});

app.get("/api/health", async (req, res) => {
  try {
    const [[row]] = await db.query("SELECT DATABASE() AS database_name");
    res.json({ success: true, message: "MySQL connected successfully.", database: row.database_name });
  } catch (error) {
    const reference = logFailure(req, error, 503);
    res.status(503).json({
      success: false,
      message: "MySQL connection failed.",
      code: error.code,
      reference,
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/student/ai", require("./advisorRoutes"));
app.use("/api/materials", require("./materials"));
app.use("/api", require("./portalRoutes"));

app.use((req, res) => res.status(404).json({ success: false, message: "Endpoint not found." }));
app.use(require("./middleware/errors"));

async function start() {
  if (testing) await require("./config/testEnv").verifyTestDatabase(db);
  app.listen(port, host, error => {
    if (error) {
      console.error("Backend startup failed:", error.message);
      process.exitCode = 1;
      return;
    }
    console.log(`Backend listening on ${host}:${port}`);
  });
}

if (require.main === module) {
  start().catch(error => {
    console.error("Backend startup failed:", error.code || error.message);
    process.exitCode = 1;
    void db.end();
  });
}

module.exports = app;
