const { query } = require("./query");

// SQL identifiers come exclusively from this closed mapping.
function profileColumns(role) {
  if (role === "Student") return { table:"students", key:"student_id", assignment:"", columns:"", insertValue:"" };
  if (role === "Faculty") return { table:"faculty", key:"faculty_id", assignment:", designation = ?", columns:", designation", insertValue:", ?" };
  throw new TypeError("Unknown profile role");
}

function lockContact(connection, values, role) {
  const { table, key } = profileColumns(role);
  return query(connection, `SELECT email, phone FROM ${table} WHERE ${key} = ? FOR UPDATE`, values);
}

function updateContact(connection, values, role) {
  const { table, key } = profileColumns(role);
  return query(connection, `UPDATE ${table} SET email = ?, phone = ? WHERE ${key} = ?`, values);
}

function lockProfile(connection, values, role) {
  const { table, key } = profileColumns(role);
  return query(connection, `SELECT * FROM ${table} WHERE ${key} = ? FOR UPDATE`, values);
}

function updateProfile(connection, values, role) {
  const { table, key, assignment } = profileColumns(role);
  return query(connection, `UPDATE ${table} SET full_name = ?, email = ?, phone = ?, department = ?
      ${assignment} WHERE ${key} = ?`, values);
}

function createProfile(connection, values, role) {
  const { table, key, columns, insertValue } = profileColumns(role);
  return query(connection, `INSERT INTO ${table} (${key}, full_name, email, phone, department${columns})
      VALUES (?, ?, ?, ?, ?${insertValue})`, values);
}

function createAccount(connection, values) {
  return query(connection, "INSERT INTO portal_users(user_id,full_name,role,password_salt,password_hash) VALUES (?,?,?,?,?)", values);
}

function updateAccountName(connection, values) {
  return query(connection, "UPDATE portal_users SET full_name = ? WHERE user_id = ? AND role = ?", values);
}

function lockAccount(connection, values) {
  return query(connection, "SELECT user_id, is_active FROM portal_users WHERE user_id = ? AND role = ? FOR UPDATE", values);
}

function setAccountStatus(connection, values) {
  return query(connection, "UPDATE portal_users SET is_active = ? WHERE user_id = ?", values);
}

function expireSessions(connection, values) {
  return query(connection, "UPDATE portal_sessions SET expires_at = UTC_TIMESTAMP() WHERE user_id = ? AND expires_at > UTC_TIMESTAMP()", values);
}

module.exports = { lockContact, updateContact, lockProfile, updateProfile, createProfile, createAccount, updateAccountName, lockAccount, setAccountStatus, expireSessions };
