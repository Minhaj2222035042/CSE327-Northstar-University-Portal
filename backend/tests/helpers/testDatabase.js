const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const mysql = require("mysql2/promise");
const { TEST_DATABASE, testDatabaseConfig, verifyTestDatabase } = require("../../config/testEnv");

const source = "northstar_portal_db";
const tables = [
  "students", "faculty", "courses", "sections", "enrollments", "attendance_sessions",
  "attendance_marks", "draft_grades", "published_grades", "student_payments",
  "faculty_payments", "activity_history", "portal_users", "portal_sessions",
  "student_invoices", "advisor_rules",
];
const migrations = ["northstar_upgrade.sql", "northstar_phase2_upgrade.sql"];

async function applyMigrations(connection) {
  await verifyTestDatabase(connection);
  for (const file of migrations) {
    const sql = readFileSync(join(__dirname, "../../../database", file), "utf8");
    assert(!/^\s*USE\b/im.test(sql));
    await connection.query(sql);
  }
}

async function withFixture(work, { migrate = true } = {}) {
  assert(process.argv.includes("--reset-test-db"), "Pass --reset-test-db after approving the fixture reset.");
  const { database, ...server } = testDatabaseConfig();
  const connection = await mysql.createConnection({ ...server, multipleStatements: true, dateStrings: true });
  try {
    const [[{ acquired }]] = await connection.execute("SELECT GET_LOCK(?, 0) AS acquired", [database]);
    assert.equal(acquired, 1, "Another Phase 3 database test run is active.");

    const [definitions] = await connection.execute(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'",
      [source]);
    const names = new Set(definitions.map(row => row.name));
    assert(tables.slice(0, 12).every(name => names.has(name)), "The installed starter schema is incomplete.");
    const ddl = [];
    for (const name of tables.filter(name => names.has(name))) {
      const [[row]] = await connection.query("SHOW CREATE TABLE ??.??", [source, name]);
      ddl.push(row["Create Table"]);
    }
    const [[view]] = await connection.query("SHOW CREATE VIEW ??.??", [source, "v_section_enrollment"]);
    const select = view["Create View"].match(/\bAS\s+select\b[\s\S]*$/i)?.[0];
    assert(select, "Could not read the starter catalog view definition.");
    ddl.push("CREATE SQL SECURITY INVOKER VIEW v_section_enrollment " + select);

    const [[existing]] = await connection.execute(
      "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?", [database]);
    if (existing) {
      await connection.query("USE ??", [database]);
      await verifyTestDatabase(connection);
      await connection.query("DROP DATABASE ??", [database]);
    }
    await connection.query("CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", [database]);
    await connection.query("USE ??", [database]);
    const [[identity]] = await connection.query("SELECT DATABASE() AS name");
    assert.equal(identity.name, TEST_DATABASE);
    await connection.query("CREATE TABLE northstar_phase3_fixture (fixture_id TINYINT PRIMARY KEY)");
    await connection.query("INSERT INTO northstar_phase3_fixture VALUES (1)");
    await verifyTestDatabase(connection);
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    try {
      for (const statement of ddl) {
        await connection.query(statement.replaceAll(`\`${source}\`.`, `\`${database}\`.`));
      }
    } finally {
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    }
    if (migrate) await applyMigrations(connection);
    return await work(connection);
  } finally {
    await connection.end();
  }
}

module.exports = { withFixture, applyMigrations };
