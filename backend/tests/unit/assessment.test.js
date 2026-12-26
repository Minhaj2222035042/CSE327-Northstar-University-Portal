const { test } = require("node:test");
const assert = require("node:assert/strict");
const { policy, score } = require("../../assessment");

test("thresholds, precision and configurable maximums", () => {
  for (const [mark, letter] of policy.thresholds) {
    assert.equal(score([100,0,0,0,0], [mark,null,null,null,null], true).grade, letter);
  }
  assert.equal(score(policy.weights, [15,10,5,30,32.99], true).grade, "A-");
  assert.throws(() => score(policy.weights, [16,10,5,30,30], false));
  assert.throws(() => score([10,10,5,30,40], [10,10,5,30,30], false));
});

test("missing marks remain incomplete and block publication", () => {
  const marks = [null,10,5,30,40];
  assert.equal(score(policy.weights, marks, false).total, null);
  assert.throws(() => score(policy.weights, marks, true));
  assert.equal(score(policy.weights, [0,10,5,30,40], true).grade, "B");
});
