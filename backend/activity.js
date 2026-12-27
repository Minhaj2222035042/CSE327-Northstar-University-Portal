const states = ["Successful", "Failed", "Pending"];
const day = date => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dhaka" }).format(date);

// Only known academic and directory fields belong in the audit trail.
const fields = new Set(("studentId sectionId facultyId name department title code section capacity schedule room semester " +
  "full_name course_code section_number schedule_text faculty_id is_active credits active status grade points total planned").split(" "));
function clean(value, type) {
  if (value == null) return undefined;
  if (/payment/i.test(type)) return ["Pending","Verified","Rejected","Paid"].includes(value) ? value : undefined;
  if (Array.isArray(value)) return value.filter(v => ["email","phone"].includes(v));
  if (typeof value !== "object") return ["Section","Semester","Student","Faculty","Course"].includes(type) ? value : undefined;
  return Object.fromEntries(Object.entries(value).flatMap(([key,v]) => {
    if (type==="Grade" && key==="marks" && Array.isArray(v) && v.length===5 &&
        v.every(n=>n===null || Number.isFinite(n))) return [[key,v]];
    if (fields.has(key) && typeof v !== "object") return [[key,v]];
    if (/^[\w-]{1,20}$/.test(key) && !/pass|token|secret|key|hash/i.test(key)) {
      if (["Present","Absent","Late","A","A-","B+","B","B-","C+","C","C-","D+","D","F"].includes(v)) return [[key,v]];
      if (v && typeof v === "object" && "grade" in v) return [[key, v.grade || "Incomplete"]];
    }
    return [];
  }));
}

async function audit(db, user, { action, type = "Account", id = user.id, sectionId = null,
  previousValue, newValue, note, reason, status = "Successful", semester, course }) {
  const description = type === "Material" ? note : action.startsWith("Attendance") ? note?.match(/\d{4}-\d{2}-\d{2}/)?.[0] : undefined;
  const details = { status, semester, course, description, reason, previousValue: clean(previousValue,type), newValue: clean(newValue,type) };
  await db.execute(`INSERT INTO activity_history (source, actor_id, actor_name, section_id, activity_type,
    change_details, activity_timestamp, target_type, target_id) VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(),?,?)`,
    [user.role,user.id,user.name || user.id,sectionId,action,JSON.stringify(details),type,id]);
}

function format(row) {
  const { details, ...item } = row;
  let data;
  try { data = typeof details === "string" ? JSON.parse(details) : details; } catch { data = null; }
  const target = [item.targetType,item.targetId].filter(Boolean).join(" ");
  const sessionDate = data?.session_date || data?.description;
  const count = Number(data?.students_marked ?? data?.students_graded);
  const subject = [item.course,item.sectionNumber && "Section "+item.sectionNumber].filter(Boolean).join(" ");
  const description = [
    item.action,subject || target,
    ["Grade","Attendance"].includes(item.targetType) && typeof data?.reason==="string" && data.reason,
    item.targetType==="Material" && typeof data?.description==="string" && data.description,
    /^\d{4}-\d{2}-\d{2}$/.test(sessionDate) && sessionDate,
    Number.isInteger(count) && count>0 && count+" students",
  ].filter(Boolean).join(" - ");
  return { ...item, timestamp: row.timestamp.replace(" ","T")+"Z",
    status: states.includes(data?.status) ? data.status : "Successful",
    previousValue: clean(data?.previousValue,item.targetType), newValue: clean(data?.newValue,item.targetType),
    note:description };
}

const source = ` FROM activity_history h
  LEFT JOIN sections s ON s.section_id=h.section_id
  LEFT JOIN students st ON h.source='Student' AND st.student_id=h.actor_id
  LEFT JOIN faculty f ON h.source='Faculty' AND f.faculty_id=h.actor_id`;
const department = "COALESCE(st.department,f.department)";
const term = "COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(h.change_details,'$.semester')),'null'),s.semester)";
const statusExpr = "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(h.change_details,'$.status')),'Successful')";
const course = "COALESCE(s.course_code,IF(h.target_type='Course',h.target_id,NULL))";
const columns = `h.activity_id id,h.source actorRole,h.actor_id actorId,h.actor_name actorName,
  h.activity_type action,h.target_type targetType,h.target_id targetId,h.activity_timestamp timestamp,
  h.change_details details,h.section_id section,s.section_number sectionNumber,${course} course,
  ${term} semester,${department} department`;

async function activities(db, q={}, id, recent=false) {
  const conditions = [], args = [];
  for (const key of ["role","action","department","semester","course","section","status","search","from","to","limit","page","sort"]) {
    if (q[key] != null && !["string","number"].includes(typeof q[key]))
      throw Object.assign(new Error("Invalid activity filter."),{status:400});
  }
  if ([q.from,q.to].some(d=>d && (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(Date.parse(d)) ||
      !new Date(d).toISOString().startsWith(d))) || (q.from && q.to && q.from>q.to))
    throw Object.assign(new Error("Choose a valid date range."),{status:400});
  const add = (sql,...values) => { conditions.push(sql); args.push(...values); };
  const filters = {role:"h.source",action:"h.activity_type",department,semester:term,course,
    section:"s.section_number",status:statusExpr};
  if (id) add("h.activity_id=?",id);
  else {
    for (const [key,expr] of Object.entries(filters)) if (q[key]) add(expr+"=?",String(q[key]));
    if (q.search) add("LOCATE(LOWER(?),LOWER(CONCAT_WS(' ',h.actor_id,h.actor_name,h.activity_type,h.target_id)))>0",String(q.search).trim());
    if (q.from) add("h.activity_timestamp >= DATE_SUB(DATE(?),INTERVAL 6 HOUR)",String(q.from));
    if (q.to) add("h.activity_timestamp < DATE_ADD(DATE(?),INTERVAL 18 HOUR)",String(q.to));
  }
  const where = conditions.length ? " WHERE "+conditions.join(" AND ") : "";
  const limit = [10,25,50].includes(Number(q.limit)) ? Number(q.limit) : 10;
  const page = Math.max(1,Math.min(10000000,parseInt(q.page,10)||1));
  const dir = q.sort === "oldest" ? "ASC" : "DESC";
  const [rows] = await db.execute(`SELECT ${columns} ${source} ${where} ORDER BY h.activity_timestamp ${dir},h.activity_id ${dir}
    LIMIT ${limit} OFFSET ${(page-1)*limit}`,args);
  if (id) return rows[0] && format(rows[0]);
  if (recent) return {rows:rows.map(format)};
  const countSource = q.department || q.course || q.section || q.semester ? source : " FROM activity_history h";
  const [[count]] = await db.execute("SELECT COUNT(*) n "+countSource+where,args);
  return { rows:rows.map(format), total:Number(count.n), page, limit };
}

async function activitySummary(db) {
  const [counts] = await db.execute(`SELECT source,COUNT(*) n,
    SUM(DATE(activity_timestamp + INTERVAL 6 HOUR)=?) today FROM activity_history GROUP BY source`,[day(new Date())]);
  const result = {total:0,today:0,Student:0,Faculty:0,Admin:0,System:0};
  for (const row of counts) {
    result[row.source]=Number(row.n);
    result.total+=Number(row.n);
    result.today+=Number(row.today);
  }
  return result;
}

async function options(db) {
  // Collect independent filter lists without materializing every actor/course combination.
  const queries = {
    action:"SELECT DISTINCT activity_type v FROM activity_history",
    department:"SELECT department v FROM students UNION SELECT department FROM faculty",
    course:"SELECT course_code v FROM courses",
    section:"SELECT DISTINCT section_number v FROM sections",
    semester:"SELECT semester v FROM academic_terms UNION SELECT DISTINCT semester FROM sections",
  };
  const lists = await Promise.all(Object.entries(queries).map(async ([key,sql])=>{
    const [rows] = await db.query(sql);
    return [key,rows.map(r=>r.v).filter(Boolean).sort()];
  }));
  return Object.fromEntries(lists);
}

module.exports = { audit, activities, activitySummary, options, format };
