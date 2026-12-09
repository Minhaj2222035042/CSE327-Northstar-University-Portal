const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scrypt = promisify(crypto.scrypt);
const demos = [
  { id: "2026001", name: "Northstar Demo Student", role: "Student", password: "Student@123" },
  { id: "F001", name: "Northstar Demo Faculty", role: "Faculty", password: "Faculty@123" },
  { id: "A001", name: "Northstar Demo Admin", role: "Admin", password: "Admin@123" },
];

async function reserveId(connection, demo) {
  const profile = demo.role === "Student" ? { table: "students", key: "student_id" }
    : demo.role === "Faculty" ? { table: "faculty", key: "faculty_id" } : null;

  for (let attempt = 0; attempt < 100; attempt++) {
    const id = attempt === 0 ? demo.id : `${demo.id}-DEMO${attempt === 1 ? "" : attempt}`;
    const [[account]] = await connection.execute(
      "SELECT full_name, role, is_active, password_salt, password_hash FROM portal_users WHERE user_id = ? FOR UPDATE", [id]);
    if (account) {
      if (account.full_name !== demo.name || account.role !== demo.role || !account.is_active) continue;
      const hash = (await scrypt(demo.password, account.password_salt, 64)).toString("hex");
      if (hash === account.password_hash) return id;
      continue;
    }
    if (profile) {
      const [[existing]] = await connection.execute(
        `SELECT full_name FROM ${profile.table} WHERE ${profile.key} = ? FOR UPDATE`, [id]);
      if (existing && ![demo.name, `Demo ${demo.role}`].includes(existing.full_name)) continue;
      if (!existing) {
        await connection.execute(`INSERT INTO ${profile.table} (${profile.key}, full_name) VALUES (?, ?)`, [id, demo.name]);
      }
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = (await scrypt(demo.password, salt, 64)).toString("hex");
    await connection.execute(
      "INSERT INTO portal_users (user_id, full_name, role, password_salt, password_hash) VALUES (?, ?, ?, ?, ?)",
      [id, demo.name, demo.role, salt, hash]);
    return id;
  }
  throw new Error(`No available demo ID for ${demo.role}.`);
}

async function assignDemoSection(connection, facultyId) {
  const [[assigned]] = await connection.execute(
    "SELECT 1 FROM sections WHERE faculty_id = ? AND is_active = 1 LIMIT 1", [facultyId]);
  if (assigned) return;
  const title = "Northstar Demo Course";
  let code;
  for (let attempt = 1; attempt <= 100 && !code; attempt++) {
    const candidate = `NSDEMO${attempt}`;
    const [[row]] = await connection.execute("SELECT course_title FROM courses WHERE course_code = ? FOR UPDATE", [candidate]);
    if (row && row.course_title !== title) continue;
    if (!row) await connection.execute("INSERT INTO courses (course_code, course_title, credits) VALUES (?, ?, 3)", [candidate, title]);
    code = candidate;
  }
  if (!code) throw new Error("No available demonstration course code.");
  const [rows] = await connection.execute("SELECT section_number FROM sections WHERE course_code = ?", [code]);
  const sections = new Set(rows.map(row => row.section_number));
  let number = 1;
  while (sections.has(String(number))) number++;
  await connection.execute(`
    INSERT INTO sections (section_id, course_code, section_number, faculty_id, capacity, schedule_text, room, semester)
    VALUES (?, ?, ?, ?, 20, 'Mon 10:00 AM', 'Demo room', 'Demo term')`,
    [crypto.randomUUID(), code, String(number), facultyId]);
}

async function seedDemoAccounts(connection) {
  const output = [];
  await connection.beginTransaction();
  try {
    for (const demo of demos) {
      const id = await reserveId(connection, demo);
      if (demo.role === "Faculty") await assignDemoSection(connection, id);
      output.push({ id, role: demo.role });
    }
    await connection.commit();
    return output;
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

async function main() {
  const db = require("./config/db");
  const connection = await db.getConnection();
  try {
    const [[{ name }]] = await connection.query("SELECT DATABASE() AS name");
    if (process.argv[2] !== name) throw new Error("Pass the target database name as the only argument.");
    console.table(await seedDemoAccounts(connection));
  } finally {
    connection.release();
    await db.end();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedDemoAccounts };
