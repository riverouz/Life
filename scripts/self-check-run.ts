import assert from "node:assert/strict";
import { applyAction, getState } from "../lib/store.ts";

const viewer = { name: "Dev Viewer", simulated: true, stage: "production" as const };

export async function run(): Promise<void> {
  const owner = "user:self-check";
  const other = "user:someone-else";

  const before = await getState(owner, viewer, "2026-12-08", null);
  assert.equal(before.weekNumber, null);
  assert.equal(before.warning, "none");
  assert.equal(before.profile.heightCm, 177);
  assert.equal(before.profile.startWeightKg, 105);
  assert.equal(before.profile.weddingOn, "2027-03-31");
  assert.equal(before.habits.every((habit) => habit.done === false), true);
  assert.equal(before.todayDone, false);

  const water = await applyAction(owner, viewer, {
    action: "checkin",
    day: "2026-12-08",
    slug: "water",
    done: true,
  });
  assert.equal(water.habits.find((habit) => habit.slug === "water")?.done, true);
  assert.equal(water.todayDone, false);

  const both = await applyAction(owner, viewer, {
    action: "checkin",
    day: "2026-12-08",
    slug: "walk",
    done: true,
  });
  assert.equal(both.todayDone, true);
  assert.equal(both.streak, 1);

  const slipped = await getState(owner, viewer, "2026-12-10", null);
  assert.equal(slipped.warning, "slipped");
  assert.equal(slipped.streak, 0);

  const two = await getState(owner, viewer, "2026-12-11", null);
  assert.equal(two.warning, "two");

  const back = await applyAction(owner, viewer, {
    action: "checkin",
    day: "2026-12-11",
    habitDay: "2026-12-10",
    slug: "water",
    done: true,
  });
  await applyAction(owner, viewer, {
    action: "checkin",
    day: "2026-12-11",
    habitDay: "2026-12-10",
    slug: "walk",
    done: true,
  });
  const kept = await getState(owner, viewer, "2026-12-11", null);
  assert.equal(kept.warning, "none");
  assert.equal(kept.streak, 1);
  assert.equal(back.habits.length, 2);

  await applyAction(owner, viewer, {
    action: "checkin",
    day: "2026-12-11",
    slug: "water",
    done: true,
  });
  await applyAction(owner, viewer, {
    action: "checkin",
    day: "2026-12-11",
    slug: "walk",
    done: true,
  });
  const finished = await getState(owner, viewer, "2026-12-11", null);
  assert.equal(finished.warning, "none");
  assert.equal(finished.todayDone, true);

  const weighed = await applyAction(owner, viewer, {
    action: "weight",
    day: "2026-12-11",
    kg: 104.2,
  });
  assert.equal(weighed.latestWeight?.kg, 104.2);
  assert.equal(weighed.chart.some((point) => point.source === "start"), true);
  assert.equal(weighed.chart.some((point) => point.source === "log"), true);

  const goal = await applyAction(owner, viewer, {
    action: "profile",
    day: "2026-12-11",
    preferredName: "Sam",
    heightCm: 177,
    startWeightKg: 105,
    startWeightOn: "2026-11-29",
    goalWeightKg: 90,
    weddingOn: "2027-03-31",
    deskHours: 12,
  });
  assert.equal(goal.profile.preferredName, "Sam");
  assert.equal(goal.pace?.fast, true);
  assert.equal(goal.profile.fuelOn, false);

  const phases = await applyAction(owner, viewer, {
    action: "phases",
    day: "2026-12-11",
    fuelOn: true,
  });
  assert.equal(phases.profile.fuelOn, true);
  assert.equal(phases.profile.mealsOn, false);
  assert.equal(phases.profile.preferredName, "Sam");

  const fuel = await applyAction(owner, viewer, {
    action: "fuel",
    day: "2026-12-11",
    protein: true,
  });
  assert.equal(fuel.fuel.protein, true);
  assert.equal(fuel.fuel.creatine, false);
  assert.equal(fuel.fuel.swap.length > 0, true);

  const sleep = await applyAction(owner, viewer, {
    action: "sleep",
    day: "2026-12-11",
    hours: 7.5,
    screensDown: true,
  });
  assert.equal(sleep.sleep.hours, 7.5);
  assert.equal(sleep.sleep.screensDown, true);
  assert.equal(sleep.sleep.lightsLow, false);

  const machine = await applyAction(owner, viewer, {
    action: "machine",
    day: "2026-12-11",
    name: "Bench",
    note: "Flat, in the spare room",
  });
  assert.equal(machine.machines.length, 1);
  const machineId = machine.machines[0]?.id ?? "";
  assert.equal(machineId.length > 0, true);

  const workout = await applyAction(owner, viewer, {
    action: "workout",
    day: "2026-12-11",
    label: "Bench",
    minutes: 12,
    note: "Easy",
  });
  assert.equal(workout.workouts[0]?.minutes, 12);

  const note = await applyAction(owner, viewer, {
    action: "journal",
    day: "2026-12-11",
    body: "Desk ran long.",
  });
  assert.equal(note.journal, "Desk ran long.");

  const stranger = await getState(other, viewer, "2026-12-11", null);
  assert.equal(stranger.todayDone, false);
  assert.equal(stranger.latestWeight, null);
  assert.equal(stranger.machines.length, 0);
  assert.equal(stranger.journal, "");
  assert.equal(stranger.profile.fuelOn, false);

  const removed = await applyAction(owner, viewer, {
    action: "machine",
    day: "2026-12-11",
    removeId: machineId,
  });
  assert.equal(removed.machines.length, 0);
  assert.equal(removed.workouts.length, 1);

  await assert.rejects(
    () => applyAction(owner, viewer, { action: "checkin", day: "2026-12-11", habitDay: "2026-12-12", slug: "water", done: true }),
    /hasn't happened/,
  );
  await assert.rejects(
    () => applyAction(owner, viewer, { action: "weight", day: "2026-12-11", kg: 10 }),
    /35 and 250/,
  );

  console.log("self-check ok");
}
