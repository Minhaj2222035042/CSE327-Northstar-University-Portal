const { audit } = require("./activity");
const router = require("express").Router();
const multer = require("multer");
const db = require("./config/db");
const { requireSession } = require("./middleware/session");
const files = require("./materialFile");
const store = require("./repositories/materials");

const parse = multer({ limits: { fileSize: 25 * 1024 ** 2, files: 1, fields: 4, fieldSize: 10000 } }).single("file");

function check(ok, message = "Access denied.", status = 403) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

router.use(requireSession, async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const faculty = req.user.role === "Faculty";
  const adminFile = req.user.role === "Admin" && req.method === "GET" && /^\/\d+\/(preview|download)$/.test(req.path);
  check(adminFile || faculty || (req.user.role === "Student" && ["GET", "HEAD"].includes(req.method)));
  req.materialAccess = await store.access(db,req.user,adminFile);
  next();
});

router.get("/", async (req, res) => {
  const {sections,materials} = await store.list(db,req.materialAccess);
  res.json({ success: true, sections, materials });
});

async function find(connection, req, lock = false) {
  check(/^[1-9]\d{0,19}$/.test(req.params.id));
  const row = await store.find(connection,req.materialAccess,req.params.id,lock);
  check(row);
  return row;
}

router.get(["/:id/download", "/:id/preview"], async (req, res, next) => {
  const row = await find(db, req);
  const preview = req.path.split("/")[2] === "preview";
  check(!preview || row.file_type === "application/pdf", "Preview requires a PDF.", 415);
  res.set("X-Content-Type-Options", "nosniff");
  if (!preview) res.attachment(row.original_file_name);
  else res.set("Content-Disposition", "inline");
  res.type(row.file_type).sendFile(files.location(row.stored_file_name), { cacheControl: false }, error => {
    if (!error) {
      if (!preview && req.method === "GET" && res.statusCode === 200) {
        audit(db,req.user,{action:"Study material downloaded",type:"Material",id:String(row.material_id),
          sectionId:row.section_id,note:row.original_file_name}).catch(() => console.error("Download audit unavailable"));
      }
      return;
    }
    if (error.code !== "ENOENT") return next(error);
    res.removeHeader("Content-Disposition");
    res.status(404).type("json").json({ success: false, message: "File unavailable. Ask the instructor to replace it." });
  });
});

function upload(req, res, next) {
  parse(req, res, error => {
    if (!error) return next();
    const large = error.code === "LIMIT_FILE_SIZE";
    res.status(large ? 413 : 400).json({ success: false, message: large ? "Maximum file size is 25 MB." : "Invalid upload." });
  });
}

async function mutate(req, res) {
  const creating = req.method === "POST";
  const deleting = req.method === "DELETE";
  const values = {};
  if (!deleting) {
    for (const [key, max] of Object.entries({ title: 180, lecture_number: 100, description: 2000 })) {
      const value = req.body?.[key] ?? "";
      check(typeof value === "string" && value.length <= max && (value.trim() || key === "description"),
        "Invalid " + key + ".", 400);
      values[key] = value.trim();
    }
    check(!creating || req.file, "Select a file.", 400);
  }
  const conn = await db.getConnection();
  let old, fresh, committing = false;
  try {
    await conn.beginTransaction();
    if (creating) {
      check(typeof req.body.section_id === "string");
      const section = await store.lockSection(conn,req.body.section_id, req.user.id);
      check(section);
      values.section_id = section.section_id;
      values.faculty_id = req.user.id;
    } else old = await find(conn, req, true);
    if (req.file) {
      fresh = await files.save(req.file);
      Object.assign(values, fresh);
    }
    const materialId = await store.save(conn,values,old,deleting);
    await audit(conn,req.user,{action:"Study material "+(creating?"uploaded":deleting?"deleted":"updated"),
      type:"Material",id:String(materialId),sectionId:values.section_id || old.section_id,
      note:values.original_file_name || old?.original_file_name,previousValue:old && {title:old.title},
      newValue:deleting ? undefined : {title:values.title}});
    committing = true;
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    // An interrupted COMMIT may already have succeeded. Preserve its file.
    if (fresh && !committing) await files.remove(fresh.stored_file_name);
    throw error;
  } finally {
    conn.release();
  }
  if (old && (fresh || deleting)) await files.remove(old.stored_file_name);
  res.status(creating ? 201 : 200).json({ success: true });
}

router.post("/", upload, mutate);
router.put("/:id", upload, mutate);
router.delete("/:id", mutate);
module.exports = router;
