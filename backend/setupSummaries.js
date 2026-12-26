// Apply only the additive dashboard changes to older MariaDB installations.
const db = require("./config/db");
const sql = require("node:fs").readFileSync(require.resolve("../database/northstar_complete_setup.sql"), "utf8");

async function upgrade() {
  for (const prefix of [
    "CREATE TABLE IF NOT EXISTS academic_terms (",
    "ALTER TABLE sections ADD COLUMN IF NOT EXISTS semester ",
    "ALTER TABLE sections ADD COLUMN IF NOT EXISTS planned_classes ",
    "INSERT IGNORE INTO academic_terms ",
  ]) {
    const start = sql.indexOf(prefix);
    if (start < 0) throw Error("Missing setup statement " + prefix);
    if (prefix.startsWith("INSERT") && (await db.query("SELECT 1 FROM academic_terms LIMIT 1"))[0].length) continue;
    await db.query(sql.slice(start, sql.indexOf(";", start)));
  }
}
upgrade().finally(() => db.end());
