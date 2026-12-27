const assert = require("node:assert/strict");
const { test } = require("node:test");
const { studentAcademicSummaries } = require("../../academicSummary");

test("published grades use credit-weighted semester and cumulative GPA and exclude failed credits from completed credits", () => {
  const students = [{ id: "QA" }];
  const sections = [{ id: "A", credits: 3 }, { id: "B", credits: 1 }, { id: "C", credits: 2 }];
  const enrollments = sections.map(({ id }) => ({ studentId: "QA", sectionId: id }));
  const published = [
    { studentId: "QA", sectionId: "A", semester: "Spring", grade: "A" },
    { studentId: "QA", sectionId: "B", semester: "Spring", grade: "B" },
    { studentId: "QA", sectionId: "C", semester: "Fall", grade: "F" },
    { studentId: "Other", sectionId: "A", semester: "Spring", grade: "F" },
  ];
  assert.deepEqual(studentAcademicSummaries(students, sections, enrollments, published), [{
    studentId: "QA", cgpa: 2.5, gradedCredits: 6, completedCredits: 4, coursesGraded: 3,
    semesters: [
      { semester: "Spring", gpa: 3.75, gradedCredits: 4, completedCredits: 4, coursesGraded: 2 },
      { semester: "Fall", gpa: 0, gradedCredits: 2, completedCredits: 0, coursesGraded: 1 },
    ],
  }]);
});

test("empty grades and unpublished credit values have an unavailable GPA", () => {
  const students = [{ id: "QA" }];
  const sections = [{ id: "A", credits: null }];
  const enrollments = [{ studentId: "QA", sectionId: "A" }];
  const [empty] = studentAcademicSummaries(students, sections, enrollments, []);
  assert.deepEqual(empty, { studentId: "QA", cgpa: null, gradedCredits: 0, completedCredits: 0, coursesGraded: 0, semesters: [] });
  const [missing] = studentAcademicSummaries(students, sections, enrollments, [
    { studentId: "QA", sectionId: "A", semester: null, grade: "A" },
  ]);
  assert.equal(missing.cgpa, null);
  assert.equal(missing.semesters[0].semester, "Unspecified");
  assert.equal(missing.semesters[0].gpa, null);
});

test("chart, transcript and advisor agree on mixed credits and failures",()=>{
  const {results}=require("../../studentSummaries");
  const {analyze}=require("../../advisor");
  const grades=["A","B-","F"].map((grade,i)=>({grade,credits:[2,3,1][i],semester:"Spring 2026",
    studentId:"S",sectionId:String(i),sessions:0,attended:0}));
  const [student]=studentAcademicSummaries([{id:"S"}],grades.map(r=>({id:r.sectionId,credits:r.credits})),grades,grades);
  const [trend]=results(grades);
  assert.equal(student.cgpa,Number(trend.cgpa.toFixed(2)));
  assert.equal(student.completedCredits,5);
  assert.equal(student.completedCredits,trend.earned);
  assert.equal(analyze(grades).cgpa,student.cgpa.toFixed(2));
});
