function account(connection, values) {
  return connection.execute(`SELECT user_id AS id, full_name AS name, role, password_salt, password_hash
     FROM portal_users WHERE user_id = ? AND is_active = 1`, values);
}

async function profile(connection, user) {
  const profileQuery = user.role === "Student" ? "SELECT student_id AS id FROM students WHERE student_id = ?"
    : user.role === "Faculty" ? "SELECT faculty_id AS id FROM faculty WHERE faculty_id = ?" : null;
  if (!profileQuery) return true;
  const [[profile]] = await connection.execute(profileQuery,[user.id]);
  return profile?.id === user.id;
}

function lockAccount(connection, values) {
  return connection.execute("SELECT user_id FROM portal_users WHERE user_id = ? AND role = ? AND is_active = 1 FOR UPDATE", values);
}

function createSession(connection, values) {
  return connection.execute("INSERT INTO portal_sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))", values);
}

function removeSession(connection, values) {
  return connection.execute("DELETE FROM portal_sessions WHERE token_hash = ?", values);
}

function sessionActor(connection, values) {
  return connection.execute(`SELECT u.user_id id,u.full_name name,u.role FROM portal_sessions s
      JOIN portal_users u USING(user_id) WHERE token_hash=? AND expires_at>UTC_TIMESTAMP()`, values);
}

function password(connection, values) {
  return connection.execute("SELECT password_salt,password_hash FROM portal_users WHERE user_id=?", values);
}

function replacePassword(connection, values) {
  return connection.execute("UPDATE portal_users SET password_salt=?,password_hash=? WHERE user_id=? AND password_hash=?", values);
}

function revokeOtherSessions(connection, values) {
  return connection.execute("DELETE FROM portal_sessions WHERE user_id=? AND token_hash<>?", values);
}

function activeSession(connection, values) {
  return connection.execute(`SELECT u.user_id AS id, u.full_name AS name, u.role
     FROM portal_sessions s JOIN portal_users u ON u.user_id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND u.is_active = 1`, values);
}

module.exports = { account, profile, lockAccount, createSession, removeSession, sessionActor, password, replacePassword, revokeOtherSessions, activeSession };
