const { audit } = require("./activity");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const router = require("express").Router();
const db = require("./config/db");
const { production } = require("./config/env");

const scrypt = promisify(crypto.scrypt);
const roles = new Set(["Student", "Faculty", "Admin"]);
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
  const [rows] = await db.execute(
    `SELECT u.user_id AS id, u.full_name AS name, u.role
     FROM portal_sessions s JOIN portal_users u ON u.user_id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND u.is_active = 1`,
    [hash(token, req.headers.authorization !== undefined)]
  );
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

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

async function login(req, res, mobile) {
  const { userId, password } = req.body || {};
  const role = mobile ? "Student" : req.body?.role;
  if (typeof userId !== "string" || !userId.trim() || userId.trim().length > 20 ||
      typeof password !== "string" || !password || password.length > 256 ||
      (role !== undefined && !roles.has(role))) {
    return res.status(400).json({ success: false, message: "Enter a valid University ID, password and role." });
  }

  const [rows] = await db.execute(
    `SELECT user_id AS id, full_name AS name, role, password_salt, password_hash
     FROM portal_users WHERE user_id = ? AND is_active = 1`,
    [userId.trim()]
  );
  const user = rows[0];
  const correctFormat = /^[a-f\d]{128}$/i.test(user?.password_hash || "");
  const actual = await scrypt(password, user?.password_salt || "northstar-dummy-salt", 64);
  const expected = correctFormat ? Buffer.from(user.password_hash, "hex") : Buffer.alloc(64);
  const passwordMatches = crypto.timingSafeEqual(actual, expected);
  if (!user || !correctFormat || !passwordMatches || (role && user.role !== role)) {
    return unauthorized(res, "University ID, password or role is incorrect.");
  }

  const profileQuery = user.role === "Student" ? "SELECT student_id AS id FROM students WHERE student_id = ?"
    : user.role === "Faculty" ? "SELECT faculty_id AS id FROM faculty WHERE faculty_id = ?" : null;
  if (profileQuery) {
    const [[profile]] = await db.execute(profileQuery, [user.id]);
    if (profile?.id !== user.id) {
      return res.status(403).json({ success: false, message: "No matching university profile is linked to this account. Contact the portal administrator." });
    }
  }

  const token = crypto.randomBytes(32).toString("hex");
  const previous = mobile || req.headers.authorization !== undefined ? null : sessionToken(req);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[active]] = await connection.execute(
      "SELECT user_id FROM portal_users WHERE user_id = ? AND role = ? AND is_active = 1 FOR UPDATE",
      [user.id, user.role]
    );
    if (!active) {
      await connection.rollback();
      return unauthorized(res, "University ID, password or role is incorrect.");
    }
    await connection.execute(
      "INSERT INTO portal_sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))",
      [hash(token, mobile), user.id]
    );
    if (previous) await connection.execute("DELETE FROM portal_sessions WHERE token_hash = ?", [hash(previous)]);
    await audit(connection,user,{action:"Successful login"});
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  if (!mobile) res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionLifetime });
  res.json({
    success: true, user: { id: user.id, name: user.name, role: user.role },
    ...(mobile && { token }),
  });
}

router.post("/login", (req, res) => login(req, res, false));
router.post("/mobile/login", (req, res) => login(req, res, true));

router.get("/me", requireSession, (req, res) => res.json({ success: true, user: req.user }));

router.post("/logout", async (req, res) => {
  const token = sessionToken(req);
  res.clearCookie(cookieName, cookieOptions);
  if (token) {
    const key = hash(token,req.headers.authorization !== undefined);
    const [[user]] = await db.execute(`SELECT u.user_id id,u.full_name name,u.role FROM portal_sessions s
      JOIN portal_users u USING(user_id) WHERE token_hash=? AND expires_at>UTC_TIMESTAMP()`,[key]);
    const [removed] = await db.execute("DELETE FROM portal_sessions WHERE token_hash = ?", [key]);
    if (user && removed.affectedRows) await audit(db,user,{action:"Logout"});
  }
  res.json({ success: true });
});

module.exports = router;
module.exports.requireSession = requireSession;

async function passwordRecord(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return {salt,digest:(await scrypt(password,salt,64)).toString("hex")};
}
module.exports.passwordRecord = passwordRecord;

router.put("/password", requireSession, async (req,res) => {
  const { current, replacement } = req.body || {};
  if (typeof current !== "string" || current.length > 256 || typeof replacement !== "string" ||
      replacement.length < 10 || replacement.length > 256 || current === replacement)
    return res.status(400).json({success:false,message:"Choose a different password of 10 to 256 characters."});
  const [[record]] = await db.execute("SELECT password_salt,password_hash FROM portal_users WHERE user_id=?",[req.user.id]);
  const actual = await scrypt(current,record.password_salt,64);
  if (!crypto.timingSafeEqual(actual,Buffer.from(record.password_hash,"hex"))) {
    await audit(db,req.user,{action:"Password change",status:"Failed"});
    return res.status(400).json({success:false,message:"Current password is incorrect."});
  }
  const {salt,digest} = await passwordRecord(replacement);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [updated] = await conn.execute("UPDATE portal_users SET password_salt=?,password_hash=? WHERE user_id=? AND password_hash=?",
      [salt,digest,req.user.id,record.password_hash]);
    if (!updated.affectedRows) throw Object.assign(new Error("Please sign in again."),{status:409});
    await conn.execute("DELETE FROM portal_sessions WHERE user_id=? AND token_hash<>?",
      [req.user.id,hash(sessionToken(req),req.headers.authorization !== undefined)]);
    await audit(conn,req.user,{action:"Password changed"});
    await conn.commit();
    res.json({success:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
});
