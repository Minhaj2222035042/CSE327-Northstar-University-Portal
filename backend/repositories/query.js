async function query(connection, sql, values = []) {
  const [rows] = await connection.execute(sql, values);
  return rows;
}

module.exports = { query };
