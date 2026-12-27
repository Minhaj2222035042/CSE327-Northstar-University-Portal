const crypto = require("node:crypto");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);

async function passwordRecord(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return {salt,digest:(await scrypt(password,salt,64)).toString("hex")};
}

module.exports = { passwordRecord, scrypt };
