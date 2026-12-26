const express = require("express");
const cors = require("cors");
const { randomUUID } = require("node:crypto");
const db = require("./config/db");
const { host, port, frontendOrigin, testing } = require("./config/env");
const authRoutes = require("./authRoutes");

const app = express();
const connectionErrors = new Set([
  "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND", "EAI_AGAIN",
  "PROTOCOL_CONNECTION_LOST", "ER_ACCESS_DENIED_ERROR", "ER_BAD_DB_ERROR", "ER_CON_COUNT_ERROR",
]);
const schemaErrors = new Set(["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"]);

function logFailure(req, error, status) {
  const reference = randomUUID();
  console.error("Northstar request failed", {
    reference,
    method: req.method,
    route: req.route?.path || "unmatched",
    status,
    code: error.code,
    sqlState: error.sqlState,
    stack: error.stack?.split("\n").slice(1, 8).join("\n"),
  });
  return reference;
}

app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(express.json({ limit: "4mb" }));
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
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const unavailable = connectionErrors.has(error.code);
  const incompatible = schemaErrors.has(error.code);
  const status = unavailable || incompatible ? 503 : error.status || 500;
  const reference = status >= 500 ? logFailure(req, error, status) : undefined;
  const message = unavailable ? "The portal database is unavailable. Try again when the database is back online."
    : incompatible ? "The portal database is missing required data structures. Contact the portal administrator."
    : status >= 500 ? "The portal server could not load this request. Retry or contact the portal administrator."
    : error.type === "entity.parse.failed" ? "The request contains invalid JSON." : error.message;
  res.status(status).json({
    success: false,
    message,
    reference,
  });
});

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
