const accounts = require("./repositories/accounts");
const { audit } = require("./activity");
const crypto = require("node:crypto");
const router = require("express").Router();
const db = require("./config/db");
const {passwordRecord, scrypt} = require("./services/password");
const {cookieName, cookieOptions, sessionLifetime, hash, sessionToken, unauthorized, requireSession} = require("./middleware/session");
const roles = new Set(["Student", "Faculty", "Admin"]);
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

  const [rows] = await accounts.account(db, [userId.trim()]);
  const user = rows[0];
  const correctFormat = /^[a-f\d]{128}$/i.test(user?.password_hash || "");
  const actual = await scrypt(password, user?.password_salt || "northstar-dummy-salt", 64);
  const expected = correctFormat ? Buffer.from(user.password_hash, "hex") : Buffer.alloc(64);
  const passwordMatches = crypto.timingSafeEqual(actual, expected);
  if (!user || !correctFormat || !passwordMatches || (role && user.role !== role)) {
    return unauthorized(res, "University ID, password or role is incorrect.");
  }

  if (!await accounts.profile(db,user)) {
      return res.status(403).json({ success: false, message: "No matching university profile is linked to this account. Contact the portal administrator." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const previous = mobile || req.headers.authorization !== undefined ? null : sessionToken(req);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[active]] = await accounts.lockAccount(connection, [user.id, user.role]);
    if (!active) {
      await connection.rollback();
      return unauthorized(res, "University ID, password or role is incorrect.");
    }
    await accounts.createSession(connection, [hash(token, mobile), user.id]);
    if (previous) await accounts.removeSession(connection, [hash(previous)]);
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
    const [[user]] = await accounts.sessionActor(db, [key]);
    const [removed] = await accounts.removeSession(db, [key]);
    if (user && removed.affectedRows) await audit(db,user,{action:"Logout"});
  }
  res.json({ success: true });
});

module.exports = router;
module.exports.requireSession = requireSession;

module.exports.passwordRecord = passwordRecord;

router.put("/password", requireSession, async (req,res) => {
  const { current, replacement } = req.body || {};
  if (typeof current !== "string" || current.length > 256 || typeof replacement !== "string" ||
      replacement.length < 10 || replacement.length > 256 || current === replacement)
    return res.status(400).json({success:false,message:"Choose a different password of 10 to 256 characters."});
  const [[record]] = await accounts.password(db, [req.user.id]);
  const actual = await scrypt(current,record.password_salt,64);
  if (!crypto.timingSafeEqual(actual,Buffer.from(record.password_hash,"hex"))) {
    await audit(db,req.user,{action:"Password change",status:"Failed"});
    return res.status(400).json({success:false,message:"Current password is incorrect."});
  }
  const {salt,digest} = await passwordRecord(replacement);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [updated] = await accounts.replacePassword(conn, [salt,digest,req.user.id,record.password_hash]);
    if (!updated.affectedRows) throw Object.assign(new Error("Please sign in again."),{status:409});
    await accounts.revokeOtherSessions(conn, [req.user.id,hash(sessionToken(req),req.headers.authorization !== undefined)]);
    await audit(conn,req.user,{action:"Password changed"});
    await conn.commit();
    res.json({success:true});
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
});
