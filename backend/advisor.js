const { gradePoints } = require("./academicSummary");
const { portalSchema } = require("./portalSchema");

function termIndex(term) {
  const match = /^(spring|summer|fall|autumn|winter)[ -]*(\d{4}|\d{2})$/i.exec(term);
  if (!match) return null;
  const year = Number(match[2]) + (match[2].length === 2 ? 2000 : 0);
  return year * 4 + ["spring","summer","fall","winter"].indexOf(match[1].toLowerCase().replace("autumn","fall"));
}

function analyze(rows, current = process.env.CURRENT_SEMESTER || "Fall 2026") {
  let credits = 0, points = 0, sessions = 0, attended = 0;
  const terms = new Map();
  const graded = [];
  for (const row of rows) {
    sessions += Number(row.sessions);
    attended += Number(row.attended);
    if (!Object.hasOwn(gradePoints, row.grade)) continue;
    const hours = Number(row.credits);
    if (row.credits != null && hours === 0) continue;
    if (!(hours > 0)) throw Object.assign(new Error("Missing course credits."), { status: 409 });
    const value = hours * gradePoints[row.grade];
    credits += hours;
    points += value;
    graded.push(row);
    const index = termIndex(row.semester);
    if (index === null) continue;
    const term = terms.get(index) || { credits: 0, points: 0 };
    term.credits += hours;
    term.points += value;
    terms.set(index, term);
  }
  const ordered = [...terms.keys()].sort((a,b) => b-a);
  const gpa = index => terms.has(index) ? Number((terms.get(index).points / terms.get(index).credits).toFixed(2)) : null;
  const previous = ordered.find(i => i < termIndex(current));
  const delta = gpa(ordered[0]) - gpa(ordered[1]);
  const weak = graded.sort((a,b) => gradePoints[a.grade] - gradePoints[b.grade])[0];
  const attendance = sessions ? Math.round(100 * attended / sessions) : null;
  const slides = rows.find(row => row.hasSlides);
  return {
    credits, points: Number(points.toFixed(6)),
    cgpa: credits ? (points / credits).toFixed(2) : null,
    previousGpa: gpa(previous)?.toFixed(2) ?? null,
    trend: ordered.length < 2 ? "Need two graded terms" : delta > 0 ? "Improving" : delta < 0 ? "Declining" : "Steady",
    tips: {
      grades: "For " + (weak?.code || "your hardest course") + ", redo two missed problems each week. Take one question to office hours. Prioritize high-credit courses to raise your CGPA.",
      attendance: (attendance === null ? "" : "Attendance including late arrivals: " + attendance + "%. ") + "Set a reminder before class and catch up on missed notes the same day.",
      slides: "After each " + (slides?.code || "course") + " lecture, close the slides and write three questions. Answer them from memory tomorrow.",
      coding: "Code one small problem daily. Trace a failing example by hand and test an edge case.",
      exams: "Two weeks before exams, start timed past papers. Keep a mistake list and retry missed questions after two days.",
      time: "On Sunday, schedule deadlines first. Reserve two 25-minute focus blocks per weekday and silence notifications."
    }
  };
}

async function records(db, id) {
  const schema = await portalSchema(db);
  const [rows] = await db.execute(`
    SELECT c.course_code AS code, c.credits, p.grade, p.semester,
      EXISTS(SELECT 1 FROM study_materials m WHERE m.section_id=s.section_id) AS hasSlides,
      COUNT(am.mark_id) AS sessions, COUNT(IF(am.attendance_status IN ('Present','Late'),1,NULL)) AS attended
    FROM students st JOIN enrollments e ON e.student_id=st.student_id
    JOIN sections s ON s.section_id=e.section_id JOIN courses c ON c.course_code=s.course_code
    LEFT JOIN published_grades p ON p.section_id=s.section_id AND p.student_id=st.student_id
    LEFT JOIN attendance_sessions a ON a.section_id=s.section_id
    LEFT JOIN attendance_marks am ON am.attendance_id=a.attendance_id AND am.student_id=st.student_id
    WHERE st.student_id=? ${schema.enrollmentDrops ? "AND e.dropped_at IS NULL" : ""}
    GROUP BY s.section_id,c.course_code,c.credits,p.grade,p.semester`, [id]);
  return analyze(rows);
}

function target({ credits, points }, goal, hours) {
  if (!Number.isFinite(goal) || goal < 0 || goal > 4 || !Number.isInteger(hours) || hours < 1 || hours > 99)
    throw Object.assign(new Error("Enter a target from 0 to 4 and 1–99 whole credits."), { status: 400 });
  const required = (goal * (credits + hours) - points) / hours;
  const requiredGpa = Math.max(0, Math.ceil(required * 100 - 1e-8) / 100);
  if (requiredGpa <= 4) return { requiredGpa, achievable: true,
    message: "Achievable. Minimum next GPA: " + requiredGpa.toFixed(2) + " (rounded up)." };
  const pace = credits && points / credits >= 3.7 ? 4 : 3.7;
  const milestones = [1,2,3].map(n => (Math.floor(100 * (points + pace * hours * n) / (credits + hours * n) + 1e-8) / 100).toFixed(2));
  return { requiredGpa, achievable: false, milestones,
    message: "You would need " + requiredGpa.toFixed(2) + ", above 4.00. Aim for " + pace.toFixed(2) +
      " each term with the same credits. CGPA targets for terms 1–3: " + milestones.join(" → ") +
      ". Review after each term." + (goal === 4 ? " With earlier grades below A, an exact 4.00 is unreachable without grade replacement." : "") };
}

function classify(message) {
  for (const [topic, pattern] of Object.entries({
    attendance: /attend|miss|absen|late/i, coding: /programm|cod(e|ing)|debug|algorithm|problem.solv/i,
    slides: /slide|lecture|material|notes/i, exams: /exam|test|final|midterm/i,
    grades: /gpa|grade|weak|subject|math/i, plan: /week|routine|plan|schedule/i,
    time: /time|focus|procrastinat/i
  })) if (pattern.test(message)) return topic;
  return "suggestions";
}

function advice({ tips }, topic) {
  if (topic === "plan") return ["Mon & Wed: " + tips.grades, "Tue & Thu: " + tips.coding,
    "Fri: " + tips.slides, "Sat: " + tips.exams, tips.time];
  return tips[topic] ? [tips[topic]] : Object.values(tips);
}
module.exports = { records, analyze, target, classify, advice };
