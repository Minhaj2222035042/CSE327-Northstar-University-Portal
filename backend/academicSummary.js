
const gradePoints = Object.freeze({
  A: 4,
  "A-": 3.7,
  "B+": 3.3,
  B: 3,
  "B-": 2.7,
  "C+": 2.3,
  C: 2,
  "C-": 1.7,
  "D+": 1.3,
  D: 1,
  F: 0,
});

function totals(grades) {
  let gradedCredits = 0;
  let completedCredits = 0;
  let qualityPoints = 0;
  let completeCreditData = true;

  for (const { credits, grade } of grades) {
    const point = gradePoints[grade];

    if (!Number.isFinite(Number(credits)) ||
        Number(credits) <= 0 ||
        point === undefined) {
      completeCreditData = false;
      continue;
    }

    const credit = Number(credits);
    gradedCredits += credit;

    if (grade !== "F") {
      completedCredits += credit;
    }

    qualityPoints += credit * point;
  }

  const gpa =
    gradedCredits > 0 && completeCreditData
      ? Number((qualityPoints / gradedCredits).toFixed(2))
      : null;

  return {
    gpa,
    gradedCredits,
    completedCredits,
    coursesGraded: grades.length,
  };
}

function semesterHistory(sections, enrollments, published, marks) {
  const sectionMap = new Map(
    sections.map(section => [section.id, section])
  );

  const enrolledSectionIds = new Set(
    enrollments.map(enrollment => enrollment.sectionId)
  );

  const semesters = new Map();

  function getSemester(name) {
    const semester = String(name || "Unspecified").trim() || "Unspecified";

    if (!semesters.has(semester)) {
      semesters.set(semester, {
        semester,
        courses: [],
        grades: [],
        attendance: [],
      });
    }

    return semesters.get(semester);
  }

  for (const section of sections) {
    if (!enrolledSectionIds.has(section.id)) continue;

    const term = getSemester(section.semester);

    term.courses.push({
      id: section.id,
      code: section.code,
      title: section.title,
      section: section.section,
      credits: section.credits == null ? null : Number(section.credits),
    });
  }

  for (const row of published) {
    const section = sectionMap.get(row.sectionId);

    if (!section || !enrolledSectionIds.has(row.sectionId)) continue;
    if (!Object.hasOwn(gradePoints, row.grade)) continue;

    const semester = row.semester || section.semester || "Unspecified";
    const term = getSemester(semester);

    term.grades.push({
      id: section.id,
      code: section.code,
      title: section.title,
      section: section.section,
      credits: section.credits == null ? null : Number(section.credits),
      grade: row.grade,
      point: gradePoints[row.grade],
    });
  }

  for (const row of marks) {
    const section = sectionMap.get(row.sectionId);

    if (!section || !enrolledSectionIds.has(row.sectionId)) continue;

    const term = getSemester(section.semester);

    term.attendance.push({
      sectionId: row.sectionId,
      date: row.date,
    });
  }

  const ordered = [...semesters.values()].map(term => ({
    ...term,
    ...totals(term.grades),
  }));

  let cumulativeCredits = 0;
  let cumulativeQuality = 0;

  for (const term of ordered) {
    const result = totals(term.grades);

    if (result.gpa !== null) {
      cumulativeCredits += result.gradedCredits;
      cumulativeQuality += result.gpa * result.gradedCredits;
    }

    term.cgpa = cumulativeCredits > 0
      ? Number((cumulativeQuality / cumulativeCredits).toFixed(2))
      : null;
  }

  return ordered;
}

function studentAcademicSummaries(students, sections, enrollments, published) {
  const sectionCredits = new Map(
    sections.map(section => [section.id, section.credits])
  );

  const gradesByStudent = new Map(
    students.map(student => [
      student.id,
      { enrolled: new Set(), grades: [] },
    ])
  );

  for (const enrollment of enrollments) {
    gradesByStudent.get(enrollment.studentId)
      ?.enrolled.add(enrollment.sectionId);
  }

  for (const row of published) {
    const record = gradesByStudent.get(row.studentId);

    if (
      record?.enrolled.has(row.sectionId) &&
      Object.hasOwn(gradePoints, row.grade)
    ) {
      record.grades.push({
        grade: row.grade,
        credits: sectionCredits.get(row.sectionId),
        semester: row.semester || "Unspecified",
      });
    }
  }

  return [...gradesByStudent.entries()].map(
    ([studentId, { grades }]) => {
      const grouped = new Map();

      for (const grade of grades) {
        const semester = grade.semester || "Unspecified";

        if (!grouped.has(semester)) grouped.set(semester, []);
        grouped.get(semester).push(grade);
      }

      const { gpa, ...credits } = totals(grades);

      return {
        studentId,
        cgpa: gpa,
        ...credits,
        semesters: [...grouped.entries()].map(
          ([semester, rows]) => ({
            semester,
            ...totals(rows),
          })
        ),
      };
    }
  );
}

module.exports = {
  gradePoints,
  semesterHistory,
  studentAcademicSummaries,
};
