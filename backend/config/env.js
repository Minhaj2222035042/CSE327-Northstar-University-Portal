const path = require("node:path");

const testing = process.env.NODE_ENV === "test";
if (!testing) require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });

const production = process.env.NODE_ENV === "production";
const testHost = process.env.HOST === "127.0.0.1" ? "127.0.0.1" : "localhost";
const databaseName = process.env.DB_NAME || (production ? undefined : "northstar_portal_db");
const databaseUser = process.env.DB_USER || (production ? undefined : "root");

if (!testing && (!databaseName || !databaseUser)) {
  throw new Error("Set DB_NAME and DB_USER in backend/.env or the process environment.");
}

function port(name, fallback) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be a valid TCP port.`);
  }
  return value;
}

module.exports = {
  production,
  host: testing ? testHost : process.env.HOST || (production ? "0.0.0.0" : "127.0.0.1"),
  port: port("PORT", 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  testing,
  database: testing ? require("./testEnv").testDatabaseConfig() : {
    host: process.env.DB_HOST || "localhost",
    port: port("DB_PORT", 3306),
    user: databaseUser,
    password: process.env.DB_PASSWORD || "",
    database: databaseName,
  },
};
