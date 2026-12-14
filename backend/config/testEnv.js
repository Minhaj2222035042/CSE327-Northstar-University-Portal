const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { parse } = require("dotenv");

const TEST_DATABASE = process.env.NORTHSTAR_PHASE4_FIXTURE === "1"
  ? "northstar_phase4_test_db" : "northstar_portal_test_db";

function testDatabaseConfig() {
  const settings = parse(readFileSync(join(__dirname, "../.env.test")));
  if (settings.DB_NAME !== "northstar_portal_test_db" || !settings.DB_USER ||
      !["localhost", "127.0.0.1", "::1"].includes(settings.DB_HOST)) {
    throw new Error("Set DB_NAME, DB_USER and a loopback DB_HOST in backend/.env.test.");
  }
  const port = Number(settings.DB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Set a valid DB_PORT in backend/.env.test.");
  }
  return {
    database: TEST_DATABASE,
    host: settings.DB_HOST,
    port,
    user: settings.DB_USER,
    password: settings.DB_PASSWORD || "",
  };
}

async function verifyTestDatabase(connection) {
  const [[row]] = await connection.query("SELECT DATABASE() AS name");
  if (row.name !== TEST_DATABASE) throw new Error("Refusing to use a database outside the Phase 3 test environment.");
  const [[marker]] = await connection.query("SELECT fixture_id FROM northstar_phase3_fixture WHERE fixture_id = 1");
  if (!marker) throw new Error("The database is missing its Phase 3 fixture marker.");
}

module.exports = { TEST_DATABASE, testDatabaseConfig, verifyTestDatabase };
