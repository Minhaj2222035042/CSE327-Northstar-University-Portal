const db = require("../config/db");

async function transaction(work, readOnly = false, pool = db) {
  const connection = await pool.getConnection();
  try {
    if (readOnly) {
      await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      await connection.query("START TRANSACTION READ ONLY");
    } else {
      await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await connection.beginTransaction();
    }
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") error = Object.assign(new Error("That record already exists."), { status: 409 });
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { transaction };
