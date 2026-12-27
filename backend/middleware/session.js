const accounts = require("../repositories/accounts");
const crypto = require("node:crypto");
const db = require("../config/db");
const { production } = require("../config/env");
const cookieName = "northstar_session";
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: production, path: "/" };
const sessionLifetime = 8 * 60 * 60 * 1000;

function hash(token, mobile = false) {
  return crypto.createHash("sha256").update(mobile ? `mobile:${token}` : token).digest("hex");
}

function sessionToken(req) {
  if (req.headers.authorization !== undefined) {
    return /^Bearer ([a-f0-9]{64})$/i.exec(req.headers.authorization)?.[1] || null;
  }
  const token = (req.headers.cookie || "")
    .split(";")
    .map(item => item.trim())
    .find(item => item.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(token || "") ? token : null;
}

function unauthorized(res, message = "Sign in to continue.") {
  return res.status(401).json({ success: false, message });
}

async function requireSession(req, res, next) {
  const token = sessionToken(req);
  if (!token) return unauthorized(res);
  const [rows] = await accounts.activeSession(db, [hash(token, req.headers.authorization !== undefined)]);
  if (!rows.length) {
    res.clearCookie(cookieName, cookieOptions);
    return unauthorized(res, "Your session has expired. Sign in again.");
  }
  if (req.headers.authorization !== undefined && rows[0].role !== "Student") {
    return res.status(403).json({ success: false, message: "Mobile sessions require a student account." });
  }
  req.user = rows[0];
  next();
}

module.exports = { cookieName, cookieOptions, sessionLifetime, hash, sessionToken, unauthorized, requireSession };
