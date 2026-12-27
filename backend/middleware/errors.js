const { randomUUID } = require("node:crypto");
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

module.exports = function handleError(error, req, res, next) {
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
};

module.exports.logFailure = logFailure;
