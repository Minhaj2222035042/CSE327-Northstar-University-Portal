const assert = require("node:assert/strict");
const { test } = require("node:test");
const { conflictingSection } = require("../../enrollmentRules");

function section(schedule_text, semester = "Fall") {
  return { schedule_text, semester };
}

test("overlapping class hours on a shared weekday conflict", () => {
  const existing = section("Sun / Tue 10:00-11:30");
  assert.equal(conflictingSection(section("Tuesday 11:00–12:00"), [existing]), existing);
  assert.equal(conflictingSection(section("Tue 9:00 AM-10:30 AM"), [existing]), existing);
});

test("back-to-back meetings and meetings on different days or terms do not conflict", () => {
  const existing = section("Tuesday 10:00-11:30");
  for (const candidate of [section("Tue 11:30-12:00"), section("Wed 10:00-11:30"), section("Tue 10:00-11:30", "Spring")]) {
    assert.equal(conflictingSection(candidate, [existing]), undefined);
  }
  assert.equal(conflictingSection(section("Tue 10:00-11:30", " fall "), [existing]), existing);
  assert.equal(conflictingSection(section("Tue 10:00-11:30", null), [existing]), existing);
});

test("multiple meeting groups, AM/PM and legacy start-only schedules are handled", () => {
  const existing = section("Mon, Wed 9:00 AM-10:00 AM; Thu 11:00-1:00 PM");
  assert.equal(conflictingSection(section("Wed 9:30 AM"), [existing]), existing);
  assert.equal(conflictingSection(section("Thu 12:30 PM"), [existing]), existing);
  assert.equal(conflictingSection(section("Mon 10:00 AM"), [existing]), undefined);
  const startOnly = section("Mon 9 AM");
  assert.equal(conflictingSection(section("Monday 09:00"), [startOnly]), startOnly);
  assert.equal(conflictingSection(section("Monday 09:01"), [startOnly]), undefined);
});

test("blank, TBA and invalid times do not manufacture a schedule", () => {
  const existing = section("Tue 10:00-11:30");
  for (const text of [null, "", "TBA", "Tue 10:70-11:30", "Tue 11:00-10:30", "Tue 25:00"]) {
    assert.equal(conflictingSection(section(text), [existing]), undefined);
  }
});
