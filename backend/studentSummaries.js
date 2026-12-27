const { gradePoints } = require("./academicSummary");
const { portalSchema } = require("./portalSchema");

function attendance(row) {
  const present = Number(row.present), absent = Number(row.absent), completed = Number(row.completed);
  const marked = present + absent;
  return { ...row, present, absent, completed, unmarked: completed - marked,
    remaining: row.planned == null ? null : Math.max(0, row.planned - completed),
    percentage: marked ? 100 * present / marked : null };
}

function results(rows) {
  let points = 0, credits = 0, cumulativeEarned = 0;
  const history = [];
  for (const [semester, courses] of Map.groupBy(rows, row => row.semester)) {
    if (courses.some(c => !Object.hasOwn(gradePoints, c.grade) || c.credits == null)) continue;
    let attempted = 0, quality = 0, earned = 0;
    for (const course of courses) {
      const weight = Number(course.credits);
      if (weight <= 0) continue;
      attempted += weight;
      quality += gradePoints[course.grade] * weight;
      if (course.grade !== "F") earned += weight;
    }
    if (!attempted) continue;
    points += quality;
    credits += attempted;
    cumulativeEarned += earned;
    const previous = history.at(-1);
    const gpa = quality / attempted, cgpa = points / credits;
    history.push({ semester, gpa, cgpa, earned, cumulativeEarned,
      gpaChange: previous ? gpa - previous.gpa : null,
      cgpaChange: previous ? cgpa - previous.cgpa : null });
  }
  return history;
}

async function summary(db, id, kind, semester) {
  if (kind === "attendance" && semester !== undefined &&
      (typeof semester !== "string" || !/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(semester) || semester !== semester.trim())) {
    throw Object.assign(new Error("Invalid semester."), { status: 400 });
  }
  const { enrollmentDrops } = await portalSchema(db);
  const enrolled = `FROM enrollments e JOIN sections s ON s.section_id=e.section_id
    JOIN courses c ON c.course_code=s.course_code
    ${kind === "result" ? "LEFT JOIN published_grades p ON p.section_id=e.section_id AND p.student_id=e.student_id" : ""}
    JOIN academic_terms t ON (CONVERT(${kind === "result" ? "COALESCE(s.semester,p.semester)" : "s.semester"} USING utf8mb4) COLLATE utf8mb4_unicode_ci=t.semester
      ${kind === "attendance" ? "OR s.semester IS NULL" : ""})
    AND e.student_id=? ${enrollmentDrops ? "AND e.dropped_at IS NULL" : ""}`;
  if (kind === "result") {
    const [rows] = await db.execute(`SELECT t.semester,c.credits,p.grade ${enrolled}
      WHERE t.term_status='Completed' ORDER BY t.term_order`, [id]);
    return results(rows);
  }
  const [rows] = await db.execute(`SELECT t.semester,s.section_id AS id,s.course_code AS code,
    s.section_number AS section,c.course_title AS title,f.full_name AS faculty,
    s.planned_classes AS planned, COUNT(a.attendance_id) AS completed,
    COUNT(CASE WHEN m.attendance_status IN ('Present','Late') THEN 1 END) AS present,
    COUNT(CASE WHEN m.attendance_status='Absent' THEN 1 END) AS absent
    ${enrolled}
    LEFT JOIN faculty f ON f.faculty_id=s.faculty_id
    LEFT JOIN attendance_sessions a ON a.section_id=s.section_id
      AND (s.semester IS NOT NULL OR a.session_date BETWEEN t.start_date AND t.end_date)
    LEFT JOIN attendance_marks m ON m.attendance_id=a.attendance_id AND m.student_id=e.student_id
    WHERE ${semester === undefined ? "t.term_status='Current'" : "t.semester=?"} AND (s.semester IS NOT NULL OR a.attendance_id IS NOT NULL)
    GROUP BY t.semester,s.section_id,s.course_code,s.section_number,c.course_title,f.full_name,s.planned_classes
    ${semester === undefined ? "" : "HAVING COUNT(m.attendance_status) > 0"}
    ORDER BY s.course_code,s.section_number`, semester === undefined ? [id] : [id, semester]);
  return rows.map(attendance);
}
module.exports = { summary, results, attendance };
