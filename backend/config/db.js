
const mysql = require("mysql2/promise");
const { database } = require("./env");

const db = mysql.createPool({
  ...database,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  connectTimeout: 5000,
  supportBigNumbers: true,
  bigNumberStrings: true,
});

module.exports = db;
