const { test } = require("node:test");
const assert = require("node:assert/strict");
const { advise } = require("../../courseAdvisor");

function fixture() {
  const codes = ["PRE", "DONE", "DUP", "FULL", "CLASH", "GOOD", "OTHER", "UNCLEAR", "RETAKE"];
  const courses = codes.map(code => ({ id: code, code, title: code, credits: 3, active: true }));
  const sections = codes.map((code, index) => ({
    id: code, code, active: true, courseActive: true, capacity: 10, enrolled: code === "FULL" ? 10 : 1,
    semester: "Autumn", schedule: index < 5 ? "Tue 10:00-11:00" : "Wed 10:00-11:00",
  }));
  const rules = codes.filter(code => code !== "UNCLEAR" && code !== "PRE")
    .map(code => ({ code, prerequisite: "PRE" }));
  rules.push({ code: "OTHER", prerequisite: "GOOD" });
  return {
    courses, sections, enrollments: [{ sectionId: "DUP" }], faculty: [],
    published: [{ code: "PRE", grade: "A" }, { code: "DONE", grade: "B" }, { code: "RETAKE", grade: "F" }],
    advisorRules: rules,
  };
}

test("advisor explains prior passes, enrollment, unavailable seats, conflicts, incomplete rules and retakes", () => {
  const report = advise(fixture());
  const rows = new Map(report.recommendations.map(row => [row.code, row]));
  assert.match(rows.get("DONE").rejectionReasons.join(), /passing grade/);
  assert.match(rows.get("DUP").rejectionReasons.join(), /already/);
  assert.match(rows.get("FULL").sections[0].reasons.join(), /full/);
  assert.match(rows.get("CLASH").sections[0].reasons.join(), /conflicts with DUP/);
  assert.match(rows.get("OTHER").rejectionReasons.join(), /Missing prerequisites: GOOD/);
  assert.equal(rows.get("UNCLEAR").status, "conditional");
  assert.equal(rows.get("RETAKE").status, "conditional");
  assert.equal(rows.get("GOOD").rank, 1);
  assert.deepEqual(rows.get("GOOD").unlocksCourses, ["OTHER"]);
  assert.deepEqual(report.suggestedSections, [{ code: "GOOD", sectionId: "GOOD" }]);
  assert.equal(report.totalRecommendedCredits, 3);
});

test("advisor plans a compatible bundle within the credit budget even when individually eligible options overlap", () => {
  const data = fixture();
  data.published.push({ code: "GOOD", grade: "B" });
  data.advisorRules = data.advisorRules.filter(rule => rule.code !== "UNCLEAR");
  data.advisorRules.push({ code: "UNCLEAR", prerequisite: "PRE" });
  data.courses.find(row => row.code === "UNCLEAR").credits = 2;
  const report = advise(data, { creditBudget: 4 });
  assert.equal(report.recommendations.filter(row => row.status === "eligible").length, 2);
  assert.equal(report.suggestedSections.length, 1);
  assert.ok(report.totalRecommendedCredits <= 4);
  assert.match(advise(data, { creditBudget: 1 }).recommendations.find(row => row.code === "UNCLEAR").rejectionReasons.join(), /credit budget/);
});

test("advisor handles missing grades, multiple terms, no eligible courses, and an empty catalog", () => {
  const data = fixture();
  data.published = [];
  data.sections.find(row => row.code === "FULL").semester = "Spring";
  const report = advise(data);
  assert.equal(report.constraints.publishedHistoryAvailable, false);
  assert.equal(report.semester, null);
  assert.deepEqual(report.terms, ["Autumn", "Spring"]);
  assert.equal(report.recommendations.find(row => row.code === "GOOD").status, "ineligible");
  assert.equal(report.totalRecommendedCredits, 0);
  assert.equal(advise(data, { semester: "spring" }).semester, "Spring");
  assert.deepEqual(advise({ ...data, courses: [], sections: [] }).recommendations, []);
});
