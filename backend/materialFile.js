const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { promisify } = require("node:util");
const yauzl = require("yauzl");
const cfb = require("cfb");

const root = path.join(__dirname, "storage", "materials");
const types = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".ppt": "application/vnd.ms-powerpoint",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

async function matches(buffer, ext) {
  if (ext === ".pdf") {
    return /^%PDF-\d\.\d/.test(buffer.toString("latin1", 0, 10)) &&
      /startxref\s+\d+\s+%%EOF\s*$/.test(buffer.subarray(-2048).toString("latin1"));
  }
  if (ext === ".doc" || ext === ".ppt") {
    if (buffer.toString("hex", 0, 8) !== "d0cf11e0a1b11ae1") return false;
    const stream = cfb.find(cfb.read(buffer, { type: "buffer" }),
      ext === ".doc" ? "WordDocument" : "PowerPoint Document");
    return stream?.size > 16 && (ext !== ".doc" || stream.content.readUInt16LE() === 0xa5ec);
  }
  if (![".docx", ".pptx"].includes(ext) || buffer.readUInt32LE() !== 0x04034b50) return false;
  const zip = await promisify(yauzl.fromBuffer)(buffer, { lazyEntries: true });
  const word = ext === ".docx";
  const main = word ? "word/document.xml" : "ppt/presentation.xml";
  let manifest = false, document = false;
  try {
    if (zip.entryCount > 10000) return false;
    for await (const entry of zip.eachEntry()) {
      if (/vbaProject\.bin$/i.test(entry.fileName)) return false;
      if (![main, "[Content_Types].xml"].includes(entry.fileName)) continue;
      if (entry.uncompressedSize > 16 * 1024 * 1024) return false;
      const stream = await promisify(zip.openReadStream.bind(zip))(entry);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const xml = Buffer.concat(chunks).toString();
      if (entry.fileName === main) document = (word ? /<w:document\b/ : /<p:presentation\b/).test(xml);
      else manifest = xml.includes("/" + main) && !xml.includes("macroEnabled");
    }
    return manifest && document;
  } finally {
    zip.close();
  }
}

function location(name) {
  if (!/^[a-f0-9-]{36}\.(pdf|pptx?|docx?)$/.test(name)) throw new Error("Invalid storage key");
  return path.join(root, name);
}

async function remove(name) {
  try {
    await fs.unlink(location(name));
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Material cleanup failed", name, error.code);
  }
}

async function save(file) {
  const name = file.originalname;
  const ext = path.extname(name).toLowerCase();
  if (name.length > 255 || /[\\/\x00-\x1f:]/.test(name) ||
      !await matches(file.buffer, ext).catch(() => false)) {
    throw Object.assign(new Error("Choose a valid PDF, Word or PowerPoint document."), { status: 400 });
  }
  const key = randomUUID() + ext;
  await fs.mkdir(root, { recursive: true });
  try {
    await fs.writeFile(location(key), file.buffer, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") await remove(key);
    throw error;
  }
  return { original_file_name: name, stored_file_name: key, file_path: "materials/" + key,
    file_type: types[ext], file_size: file.size };
}

module.exports = { save, remove, location };
