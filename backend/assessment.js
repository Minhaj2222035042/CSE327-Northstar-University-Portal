const { gradePoints } = require("./academicSummary");

const policy = {
  weights: [15, 10, 5, 30, 40],
  thresholds: [93, 90, 87, 83, 80, 77, 73, 70, 67, 60, 0]
    .map((minimum, index) => [minimum, Object.keys(gradePoints)[index]]),
};

function check(valid, message) {
  if (!valid) throw Object.assign(new Error(message), { status: 400 });
}

function score(weights, marks, publish) {
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 100 && Number(n.toFixed(2)) === n;
  const sum = values => values.reduce((total, n) => total + Math.round(n * 100), 0) / 100;
  check(Array.isArray(weights) && weights.length === policy.weights.length &&
    weights.every(valid) && sum(weights) === 100, "Assessment weights must total 100%.");
  check(Array.isArray(marks) && marks.length === weights.length &&
    marks.every((n, i) => n === null || (valid(n) && n <= weights[i])),
    "Enter marks within each maximum with up to two decimal places.");
  const complete = marks.every((n, i) => n !== null || weights[i] === 0);
  check(!publish || complete, "Complete all weighted marks before publishing.");
  const total = complete ? sum(marks.filter(n => n !== null)) : null;
  const grade = complete ? policy.thresholds.find(([min]) => total >= min)[1] : null;
  return { weights, marks, total, grade };
}

module.exports = { policy, score };
