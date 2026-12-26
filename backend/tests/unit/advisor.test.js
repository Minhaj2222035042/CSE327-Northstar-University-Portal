const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, target, classify, advice } = require("../../advisor");
const { createStrategies } = require("../../gemini");

const profile = analyze([
  { semester: "Summer 2026", grade: "C", credits: 3, sessions: 2, attended: 1, code: "QA101" },
  { semester: "Fall 2026", grade: "A", credits: 3, sessions: 2, attended: 2, code: "QA102", hasSlides: 1 }
], "Fall 2026");

test("weighted progress, attendance, weak subject and slides stay local", () => {
  assert.equal(profile.cgpa, "3.00");
  assert.equal(profile.previousGpa, "2.00");
  assert.equal(profile.trend, "Improving");
  assert.match(profile.tips.attendance, /75%/);
  assert.match(profile.tips.grades, /QA101/);
  assert.match(profile.tips.slides, /QA102/);
  assert.equal(advice(profile, classify("weekly study plan")).length, 5);
  assert.equal(classify("practice programming"), "coding");
});

test("calculator handles boundaries, impossible goals and empty history", () => {
  assert.equal(target(profile, 3.5, 6).requiredGpa, 4);
  assert.equal(target(profile, 3.51, 6).achievable, false);
  assert.equal(target(profile, 4, 6).milestones.length, 3);
  assert.equal(target(analyze([]), 3.25, 12).requiredGpa, 3.25);
  assert.throws(() => target(profile, 3, 0));
  assert.throws(() => target(profile, 5, 12));
});

test("only canned prompts leave the server, including concurrent chat requests", async () => {
  const sent = [];
  const strategy = createStrategies(async prompt => { sent.push(prompt); return "Study tip"; });
  const secret = "Private QA101 exam score 55";
  assert.equal(await strategy(secret), null);
  await Promise.all([strategy(classify(secret)), strategy("exams")]);
  assert.equal(await strategy("exams"), "Study tip");
  assert.equal(sent.length, 1);
  assert.doesNotMatch(sent[0], /Private|QA101|55/);
});

test("invalid credentials, quota and network errors leave local plans available", async () => {
  for (const status of [400, 403, 429, 503, undefined]) {
    let calls = 0;
    const strategy = createStrategies(() => { calls++; throw Object.assign(new Error(), { status }); });
    assert.equal(await strategy("plan"), null);
    assert.equal(await strategy("grades"), null);
    assert.equal(calls, 1);
    assert.ok(advice(profile, "plan").length);
  }
});
