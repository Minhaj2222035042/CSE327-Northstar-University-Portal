const gradePoints = Object.freeze({ A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, F: 0 });

function totals(grades) {
  let gradedCredits = 0;
  let completedCredits = 0;
  let qualityPoints = 0;
  let completeCreditData = true;
  for (const { credits, grade } of grades) {
    if (!Number.isFinite(credits) || credits <= 0) {
      completeCreditData = false;
      continue;
    }
    gradedCredits += credits;
    if (grade !== "F") completedCredits += credits;
    qualityPoints += credits * gradePoints[grade];
  }
  const gpa = gradedCredits > 0 && completeCreditData ? Number((qualityPoints / gradedCredits).toFixed(2)) : null;
  return { gpa, gradedCredits, completedCredits, coursesGraded: grades.length };
}

function studentAcademicSummaries(students, sections, enrollments, published) {
  const sectionCredits = new Map(sections.map(section => [section.id, section.credits]));
  const gradesByStudent = new Map(students.map(student => [student.id, { enrolled: new Set(), grades: [] }]));
  for (const enrollment of enrollments) {
    gradesByStudent.get(enrollment.studentId)?.enrolled.add(enrollment.sectionId);
  }
  for (const row of published) {
    const record = gradesByStudent.get(row.studentId);
    if (record?.enrolled.has(row.sectionId) && Object.hasOwn(gradePoints, row.grade)) {
      record.grades.push({
        grade: row.grade, credits: sectionCredits.get(row.sectionId), semester: row.semester || "Unspecified",
      });
    }
  }
  return [...gradesByStudent.entries()].map(([studentId, { grades }]) => {
    const semesters = Map.groupBy(grades, record => record.semester);
    const { gpa, ...credits } = totals(grades);
    return {
      studentId, cgpa: gpa, ...credits,
      semesters: [...semesters.entries()].map(([semester, rows]) => ({ semester, ...totals(rows) })),
    };
  });
}

module.exports = { gradePoints, studentAcademicSummaries };
