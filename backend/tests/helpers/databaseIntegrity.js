const assert = require("node:assert/strict");

async function checkDatabaseIntegrity(connection) {
  await assert.rejects(
    connection.execute("INSERT INTO students (student_id, full_name) VALUES (?, ?)", ["202411001", "Duplicate"]),
    { code: "ER_DUP_ENTRY" },
  );
  await assert.rejects(
    connection.execute("INSERT INTO students (student_id, full_name) VALUES (?, NULL)", ["QA-NO-NAME"]),
    { code: "ER_BAD_NULL_ERROR" },
  );
  await assert.rejects(
    connection.execute("INSERT INTO enrollments (student_id, section_id) VALUES (?, ?)", ["QA-ORPHAN", "LEGACY"]),
    { code: "ER_NO_REFERENCED_ROW_2" },
  );
  await assert.rejects(
    connection.execute("INSERT INTO enrollments (student_id, section_id) VALUES (?, ?)", ["202411001", "LEGACY"]),
    { code: "ER_DUP_ENTRY" },
  );
  const [[{ mode }]] = await connection.query("SELECT @@SESSION.sql_mode AS mode");
  await connection.execute("SET SESSION sql_mode = ?", [[...new Set([...mode.split(",").filter(Boolean), "STRICT_ALL_TABLES"])].join(",")]);
  try {
    await assert.rejects(
      connection.execute("UPDATE sections SET capacity = ? WHERE section_id = ?", ["invalid number", "LEGACY"]),
      { code: "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD" },
    );
  } finally {
    await connection.execute("SET SESSION sql_mode = ?", [mode]);
  }
  const [[section]] = await connection.execute("SELECT capacity FROM sections WHERE section_id = ?", ["LEGACY"]);
  assert.equal(section.capacity, 20);
  await connection.beginTransaction();
  try {
    await connection.execute("INSERT INTO students (student_id, full_name) VALUES (?, ?)", ["QA-ROLLBACK", "Rollback fixture"]);
  } finally {
    await connection.rollback();
  }
  const [rows] = await connection.execute("SELECT student_id FROM students WHERE student_id = ?", ["QA-ROLLBACK"]);
  assert.deepEqual(rows, []);
}

module.exports = { checkDatabaseIntegrity };
