import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PLAN_START,
  addDays,
  analyze,
  countdownText,
  greeting,
  isISODate,
  kicker,
  lede,
  paceInfo,
  paceText,
  streakText,
  visibleWeekStart,
  weightLine,
  weekStartFor,
} from "./rules.ts";

test("rejects impossible dates", () => {
  assert.equal(isISODate("2026-12-09"), true);
  assert.equal(isISODate("2026-02-31"), false);
  assert.equal(isISODate("1999-01-01"), false);
  assert.equal(isISODate("09-12-2026"), false);
});

test("week blocks start on 9 December", () => {
  assert.equal(weekStartFor("2026-12-08", PLAN_START), "2026-12-09");
  assert.equal(weekStartFor("2026-12-09", PLAN_START), "2026-12-09");
  assert.equal(weekStartFor("2026-12-15", PLAN_START), "2026-12-09");
  assert.equal(weekStartFor("2026-12-16", PLAN_START), "2026-12-16");
  assert.equal(visibleWeekStart("2026-12-10", "2027-06-01", PLAN_START) < "2027-06-01", true);
});

test("the night before week 1 is not a miss", () => {
  const summary = analyze([], "2026-12-08", PLAN_START);
  assert.equal(summary.weekNumber, null);
  assert.equal(summary.warning, "none");
  assert.equal(summary.streak, 0);
  assert.equal(summary.suggestFuel, false);
  assert.equal(kicker(null, "2026-12-08"), "Before week 1");
});

test("a missed yesterday is a slip, two misses are the rule", () => {
  const slipped = analyze([], "2026-12-10", PLAN_START);
  assert.equal(slipped.warning, "slipped");
  const two = analyze([], "2026-12-11", PLAN_START);
  assert.equal(two.warning, "two");
  const kept = analyze(["2026-12-10"], "2026-12-11", PLAN_START);
  assert.equal(kept.warning, "none");
  assert.equal(kept.streak, 1);
});

test("finishing today clears the warning and counts the streak", () => {
  const done = analyze(["2026-12-09", "2026-12-10"], "2026-12-10", PLAN_START);
  assert.equal(done.warning, "none");
  assert.equal(done.streak, 2);
  assert.equal(streakText(2, true), "2 days in a row.");
  assert.equal(streakText(2, false), "2 days in a row. Today keeps it.");
});

test("a gap breaks the chain, early days can start it", () => {
  const broken = analyze(["2026-12-08", "2026-12-09"], "2026-12-11", PLAN_START);
  assert.equal(broken.streak, 0);
  const early = analyze(["2026-12-08"], "2026-12-08", PLAN_START);
  assert.equal(early.streak, 1);
});

test("fuel is suggested only after a real week", () => {
  const days = Array.from({ length: 7 }, (_, index) => addDays(PLAN_START, index));
  const tooSoon = analyze(days, "2026-12-15", PLAN_START);
  assert.equal(tooSoon.suggestFuel, false);
  const ready = analyze(days, "2026-12-16", PLAN_START);
  assert.equal(ready.suggestFuel, true);
  assert.equal(ready.weekNumber, 2);
});

test("copy stays calm", () => {
  assert.equal(greeting(8, ""), "Good morning.");
  assert.equal(greeting(8, "Sam River"), "Good morning, Sam.");
  assert.equal(greeting(23, "a@b.com"), "Good night.");
  assert.equal(greeting(4, ""), "Good night.");
  assert.equal(greeting(12, ""), "Good afternoon.");
  assert.match(
    lede({
      hour: 23,
      weekNumber: null,
      todayDone: false,
      planStartLabel: "Wednesday 9 December",
    }),
    /Week 1 starts/,
  );
  assert.match(
    lede({
      hour: 23,
      weekNumber: 1,
      todayDone: false,
      planStartLabel: "Wednesday 9 December",
    }),
    /morning/,
  );
  assert.equal(
    lede({
      hour: 9,
      weekNumber: 1,
      todayDone: false,
      planStartLabel: "Wednesday 9 December",
    }),
    "Week 1. One bottle. Five minutes.",
  );
  assert.equal(countdownText(0), "Today.");
  assert.equal(countdownText(-2), "That date has passed.");
});

test("weight and pace are arithmetic, and fast goals get a warning", () => {
  assert.match(
    weightLine({ day: "2026-12-11", kg: 104.2 }, { day: "2026-11-29", kg: 105 }),
    /0\.8 kg down/,
  );
  assert.match(weightLine(null, { day: "2026-11-29", kg: 105 }), /starting point/);
  const pace = paceInfo(104.2, 90, "2026-12-11", "2027-03-31");
  assert.ok(pace);
  assert.equal(pace.fast, true);
  assert.match(paceText(pace, false, true) ?? "", /doctor or a coach/);
  assert.equal(paceInfo(90, 90, "2026-12-11", "2027-03-31"), null);
  assert.match(paceText(null, true, true) ?? "", /at or under/);
  assert.equal(paceText(pace, false, false), null);
});
