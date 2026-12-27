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

test("compact university codes agree with long days, conflicts and room bookings", async () => {
  const {scheduledMeetings,completeSchedule}=require("../../enrollmentRules");
  const {checkBooking}=require("../../classrooms");
  for (const [code,names,time] of [
    ["ST","Sun / Tue","02:40 PM - 04:10 PM"],["MW","Monday and Wednesday","09:40 AM - 11:10 AM"],
    ["RA","Thursday, Saturday","11:20 AM - 12:50 PM"],["F","Friday","13:00-14:30"]
  ]) {
    assert.deepEqual(scheduledMeetings(code+" "+time),scheduledMeetings(names+" "+time));
    assert.ok(completeSchedule(code+" "+time));
  }
  const existing={...section("ST 02:40 PM - 04:10 PM"),room:"NAC401",section_id:"one"};
  const candidate={...section("Tuesday 15:00-16:00"),room:"NAC 401",section_id:"two"};
  assert.equal(conflictingSection(candidate,[existing]),existing);
  await assert.rejects(checkBooking({query:async()=>[[existing]]},candidate),/already booked/);
  assert.equal(completeSchedule("MW 09:40 AM"),false);
  assert.deepEqual(scheduledMeetings("ST 09:70-11:00"),[]);
});
