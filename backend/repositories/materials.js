const {portalSchema} = require("../portalSchema");

async function access(db,user,adminFile) {
  const faculty = user.role === "Faculty";
  const schema = await portalSchema(db);
  const term = schema.sectionTerms ? "s.semester" : "NULL";
  const scope = adminFile ? "1=1" : faculty ? "s.faculty_id = ? AND m.faculty_id = s.faculty_id" :
    `EXISTS (SELECT 1 FROM enrollments e WHERE e.section_id=s.section_id AND e.student_id=?
      ${schema.enrollmentDrops ? "AND e.dropped_at IS NULL" : ""})`;
  return {term,scope,user};
}

async function list(db,access) {
  const scope = access.user.role === "Faculty" ? "s.faculty_id = ?" : access.scope;
  const [sections] = await db.execute(`SELECT s.section_id, s.course_code, s.section_number,
    COALESCE(NULLIF(${access.term}, ''), 'Unspecified') semester, c.course_title
    FROM sections s JOIN courses c USING(course_code) WHERE ${scope}
    ORDER BY s.is_active DESC, ${access.term} DESC, s.course_code, s.section_number`, [access.user.id]);
  const [materials] = await db.execute(`SELECT m.material_id, m.section_id, m.title, m.lecture_number,
    m.description, m.file_type, m.file_size, m.original_file_name, m.uploaded_at, m.updated_at,
    f.full_name faculty_name FROM study_materials m JOIN sections s USING(section_id)
    JOIN faculty f ON f.faculty_id=m.faculty_id WHERE ${access.scope}
    ORDER BY m.uploaded_at DESC, m.material_id DESC`, [access.user.id]);
  return {sections,materials};
}

async function find(connection,access,id,lock) {
  const [[row]] = await connection.execute(`SELECT m.* FROM study_materials m
    JOIN sections s USING(section_id) WHERE m.material_id=CAST(? AS UNSIGNED) AND ${access.scope}
    ${lock ? "FOR UPDATE" : ""}`, access.user.role === "Admin" ? [id] : [id, access.user.id]);
  return row;
}

async function lockSection(conn,sectionId,facultyId) {
  const [[section]] = await conn.execute("SELECT section_id FROM sections WHERE section_id=? AND faculty_id=? FOR UPDATE",
    [sectionId,facultyId]);
  return section;
}

async function save(conn,values,old,deleting) {
  if (!old) return (await conn.query("INSERT INTO study_materials SET ?", [values]))[0].insertId;
  if (deleting) await conn.execute("DELETE FROM study_materials WHERE material_id=?", [old.material_id]);
  else await conn.query("UPDATE study_materials SET ? WHERE material_id=?", [values, old.material_id]);
  return old.material_id;
}

module.exports = {access,list,find,lockSection,save};
