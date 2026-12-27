const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const mysql = require("mysql2/promise");
const { TEST_DATABASE, testDatabaseConfig, verifyTestDatabase } = require("../../config/testEnv");

const setupPath = join(__dirname, "../../../database/northstar_complete_setup.sql");
const createOfficial = /^CREATE DATABASE IF NOT EXISTS northstar_portal_db\b/im;
const selectOfficial = /^USE northstar_portal_db;\s*$/im;

async function initializeFixture(connection) {
  await verifyTestDatabase(connection);
  const setup = readFileSync(setupPath, "utf8");
  assert.match(setup, createOfficial);
  assert.match(setup, selectOfficial);
  // Redirect only the two database selectors in memory. All schema and data statements come from the official SQL.
  const isolated = setup.replace(createOfficial, "CREATE DATABASE IF NOT EXISTS " + TEST_DATABASE)
    .replace(selectOfficial, "USE " + TEST_DATABASE + ";\n");
  assert.doesNotMatch(isolated.replace(/^\s*--[^\r\n]*$/gm, ""), /\bnorthstar_portal_db\b/i);
  // Keep this single connection for temporary tables and session variables.
  let batch = "";
  for (const line of isolated.split("\n")) {
    batch += line + "\n";
    if (batch.length > 256000 && !/^\s*--/.test(line) && /;\s*$/.test(line)) {
      await connection.query(batch);
      batch = "";
    }
  }
  if (batch.trim()) await connection.query(batch);
  await verifyTestDatabase(connection);
}

async function withFixture(work) {
  const fresh = process.argv.includes("--new-test-db");
  assert(fresh || process.argv.includes("--reset-test-db"), "Choose --new-test-db or --reset-test-db.");
  const { database, ...server } = testDatabaseConfig();
  assert.equal(database, TEST_DATABASE);
  const connection = await mysql.createConnection({ ...server, multipleStatements: true, dateStrings: true });
  try {
    const [[{ acquired }]] = await connection.execute("SELECT GET_LOCK(?, 0) AS acquired", [database]);
    assert.equal(acquired, 1, "Another official schema test run is active.");
    const [[existing]] = await connection.execute(
      "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?", [database]);
    if (existing) {
      assert(!fresh, "The isolated database already exists. No changes were made.");
      await connection.query("USE ??", [database]);
      await verifyTestDatabase(connection);
      await connection.query("DROP DATABASE ??", [database]);
    }
    await connection.query("CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", [database]);
    await connection.query("USE ??", [database]);
    await connection.query("CREATE TABLE northstar_official_fixture (fixture_id TINYINT PRIMARY KEY)");
    await connection.query("INSERT INTO northstar_official_fixture VALUES (1)");
    await initializeFixture(connection);
    return await work(connection);
  } finally {
    await connection.end();
  }
}

module.exports = { withFixture, initializeFixture };
