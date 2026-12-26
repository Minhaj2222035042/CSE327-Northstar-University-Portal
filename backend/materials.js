const { audit } = require("./activity");
const router = require("express").Router();
const multer = require("multer");
const db = require("./config/db");
const { requireSession } = require("./authRoutes");
const files = require("./materialFile");
const { portalSchema } = require("./portalSchema");

const parse = multer({ limits: { fileSize: 25 * 1024 ** 2, files: 1, fields: 4, fieldSize: 10000 } }).single("file");

function check(ok, message = "Access denied.", status = 403) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

router.use(requireSession, async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const faculty = req.user.role === "Faculty";
  const adminFile = req.user.role === "Admin" && req.method === "GET" && /^\/\d+\/(preview|download)$/.test(req.path);
  check(adminFile || faculty || (req.user.role === "Student" && ["GET", "HEAD"].includes(req.method)));
  const schema = await portalSchema(db);
  req.term = schema.sectionTerms ? "s.semester" : "NULL";
  req.scope = adminFile ? "1=1" : faculty ? "s.faculty_id = ? AND m.faculty_id = s.faculty_id" :
    `EXISTS (SELECT 1 FROM enrollments e WHERE e.section_id=s.section_id AND e.student_id=?
      ${schema.enrollmentDrops ? "AND e.dropped_at IS NULL" : ""})`;
  next();
});

router.get("/", async (req, res) => {
  const scope = req.user.role === "Faculty" ? "s.faculty_id = ?" : req.scope;
  const [sections] = await db.execute(`SELECT s.section_id, s.course_code, s.section_number,
    COALESCE(NULLIF(${req.term}, ''), 'Unspecified') semester, c.course_title
    FROM sections s JOIN courses c USING(course_code) WHERE ${scope}
    ORDER BY s.is_active DESC, ${req.term} DESC, s.course_code, s.section_number`, [req.user.id]);
  const [materials] = await db.execute(`SELECT m.material_id, m.section_id, m.title, m.lecture_number,
    m.description, m.file_type, m.file_size, m.original_file_name, m.uploaded_at, m.updated_at,
    f.full_name faculty_name FROM study_materials m JOIN sections s USING(section_id)
    JOIN faculty f ON f.faculty_id=m.faculty_id WHERE ${req.scope}
    ORDER BY m.uploaded_at DESC, m.material_id DESC`, [req.user.id]);
  res.json({ success: true, sections, materials });
});

async function find(connection, req, lock = false) {
  check(/^[1-9]\d{0,19}$/.test(req.params.id));
  const [[row]] = await connection.execute(`SELECT m.* FROM study_materials m
    JOIN sections s USING(section_id) WHERE m.material_id=CAST(? AS UNSIGNED) AND ${req.scope}
    ${lock ? "FOR UPDATE" : ""}`, req.user.role === "Admin" ? [req.params.id] : [req.params.id, req.user.id]);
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
      const [[section]] = await conn.execute("SELECT section_id FROM sections WHERE section_id=? AND faculty_id=? FOR UPDATE",
        [req.body.section_id, req.user.id]);
      check(section);
      values.section_id = section.section_id;
      values.faculty_id = req.user.id;
    } else old = await find(conn, req, true);
    if (req.file) {
      fresh = await files.save(req.file);
      Object.assign(values, fresh);
    }
    let materialId = old?.material_id;
    if (creating) materialId = (await conn.query("INSERT INTO study_materials SET ?", [values]))[0].insertId;
    else if (deleting) await conn.execute("DELETE FROM study_materials WHERE material_id=?", [old.material_id]);
    else await conn.query("UPDATE study_materials SET ? WHERE material_id=?", [values, old.material_id]);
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
