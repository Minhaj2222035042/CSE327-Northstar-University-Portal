import { attendanceTotals, getAcademicProgress, semesterName, semesterOrder } from "./academicProgress.js";

export function dashboardSemester(current, choice, enrolled, grades, records, summary) {
  const gradeTerms = new Map(grades.map(g => [g.id, semesterName(g.semester)]));
  const all = enrolled.map(course => {
    const term = semesterName(course.semester);
    const published = gradeTerms.get(course.id);
    return { ...course, semester: published && published !== "Unspecified" ? published : term };
  });
  const history = getAcademicProgress(all, grades, summary);
  const labels = history.terms.map(t => t.semester);
  const order = semesterOrder(current);
  const seasons = ["Spring", "Summer", "Fall"];
  const [season, year] = current.split(" ");
  const recent = [current];
  if (order !== null && seasons.includes(season)) {
    const start = Number(year) * 3 + seasons.indexOf(season);
    for (let i = start - 1; i >= start - 3; i--) {
      recent.push(seasons[i % 3] + " " + Math.floor(i / 3));
    }
  }
  const options = [...new Set([...recent, ...labels])];
  const dated = options.filter(t => semesterOrder(t) !== null).sort((a,b) => semesterOrder(b) - semesterOrder(a));
  const other = options.filter(t => semesterOrder(t) === null);
  const fallback = labels.length === 1 && semesterOrder(labels[0]) === null && labels[0] !== "Unspecified" ? labels[0] : current;
  const selected = options.includes(choice) ? choice : fallback;
  const isCurrent = selected === current;
  const term = history.terms.find(t => t.semester === selected);
  const cutoff = semesterOrder(selected);
  const provisional = isCurrent && !term && all.some(c => c.active !== false && c.semester === "Unspecified");
  const courses = provisional
    ? all.filter(c => c.active !== false && c.semester === "Unspecified")
    : (term?.courses ?? []).filter(c => !isCurrent || c.active !== false);
  const ids = new Set(courses.map(c => c.id));
  const attendanceRecords = records.filter(
    record => ids.has(record.id)
  );

  const attendance = {
    ...attendanceTotals(attendanceRecords),
    records: attendanceRecords,
  };
  const terms = history.terms.filter(t => {
    const n = semesterOrder(t.semester);
    return cutoff === null ? t.semester === selected : n !== null && n <= cutoff;
  });
  const progress = {
    ...history, terms,
    cgpa: isCurrent ? history.cgpa : term?.cgpa ?? null,
    completedCredits: isCurrent ? history.completedCredits : term?.completedCredits ?? null,
  };
  return { selected, options: [...dated, ...other], isCurrent, courses, attendance, progress,
    provisional, empty: !term && !provisional, semesterGpa: term?.gpa ?? null };
}
