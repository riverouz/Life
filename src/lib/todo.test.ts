import { describe, expect, it } from "vitest";
import { checklist, dayScore, habitPart, withModes, groupByPart, isLate, partNow, partOf, slotOf, splitTodos, todayOrder, type ChecklistInput, type TodoBase } from "./todo";

const item = (key: string, kind: TodoBase["kind"], extra: Partial<TodoBase> = {}): TodoBase => ({ key, kind, done: false, ...extra });

describe("today's to-do list", () => {
  it("puts open items in the order you'd do them and done ones after", () => {
    const { open, done } = splitTodos([
      item("note", "note"),
      item("water", "water"),
      item("walk", "habit", { time: "12:00", order: 1 }),
      item("bottle", "habit", { order: 0 }),
      item("pill", "habit", { time: "08:30", order: 2 }),
      item("weight", "weight", { done: true }),
      item("sleep", "sleep"),
      item("vitd", "supp"),
      item("stand", "stand", { done: true }),
      item("meals", "meals"),
      item("gym", "workout"),
    ]);
    expect(open.map((i) => i.key)).toEqual(["sleep", "pill", "walk", "bottle", "vitd", "gym", "water", "meals", "note"]);
    expect(done.map((i) => i.key)).toEqual(["weight", "stand"]);
  });

  it("keeps the habits' own order when there are no times", () => {
    const { open } = splitTodos([item("b", "habit", { order: 2 }), item("a", "habit", { order: 1 })]);
    expect(open.map((i) => i.key)).toEqual(["a", "b"]);
  });

  it("flags a timed item once its time has passed", () => {
    expect(isLate(item("walk", "habit", { time: "12:00" }), "12:30")).toBe(true);
    expect(isLate(item("walk", "habit", { time: "12:00" }), "11:59")).toBe(false);
    expect(isLate(item("walk", "habit", { time: "12:00", done: true }), "13:00")).toBe(false);
    expect(isLate(item("water", "water"), "23:00")).toBe(false);
  });
});


describe("parts of the day", () => {
  it("files rows by their time, or by what they are", () => {
    expect(partOf({ kind: "habit", time: "08:30" })).toBe("morning");
    expect(partOf({ kind: "habit", time: "12:00" })).toBe("day");
    expect(partOf({ kind: "habit", time: "21:00" })).toBe("evening");
    expect(partOf({ kind: "habit" })).toBe("day");
    expect(partOf({ kind: "sleep" })).toBe("morning");
    expect(partOf({ kind: "note" })).toBe("evening");
    expect([4, 5, 11, 12, 16, 17, 23].map(partNow)).toEqual(["evening", "morning", "morning", "day", "day", "evening", "evening"]);
  });

  it("groups open rows and drops empty parts", () => {
    const groups = groupByPart(
      splitTodos([item("note", "note"), item("water", "water"), item("late", "habit", { time: "20:00" })]).open,
    );
    expect(groups.map((g) => [g.part, g.items.map((i) => i.key)])).toEqual([
      ["day", ["water"]],
      ["evening", ["late", "note"]],
    ]);
  });
});

describe("a day's checklist", () => {
  const base: ChecklistInput = {
    cfg: { showSleep: true, showMood: true, showMeals: true, showNotes: true, showStands: true, waterGoal: 8, standGoal: 8, workoutGoal: 3 },
    facts: { sleep: true, weight: false, water: 8, stand: 3, meals: 3, mood: true, note: false },
    habits: [{ id: "walk", done: true, time: "12:00", order: 0 }],
    supplements: [{ id: "vitd", done: false, order: 0 }],
    away: false,
    trained: false,
    trainedWeekSoFar: 1,
  };

  it("lists everything switched on and scores it", () => {
    const rows = checklist(base);
    expect(rows.map((r) => `${r.key}:${r.done ? 1 : 0}`)).toEqual([
      "sleep:1", "weight:0", "walk:1", "vitd:0", "workout:0", "water:1", "stand:0", "meals:1", "mood:1", "note:0",
    ]);
    expect(dayScore(rows)).toBe(0.5);
  });

  it("drops switched-off rows, the met workout aim, and supplements while away", () => {
    const rows = checklist({
      ...base,
      cfg: { ...base.cfg, showSleep: false, showMeals: false, showStands: false },
      trainedWeekSoFar: 3,
      away: true,
      habits: [],
    });
    expect(rows.map((r) => r.key)).toEqual(["weight", "water", "mood", "note"]);
    expect(checklist({ ...base, trained: true, trainedWeekSoFar: 3 }).find((r) => r.key === "workout")?.done).toBe(true);
    expect(checklist({ ...base, restDay: true }).some((r) => r.key === "workout")).toBe(false);
    expect(checklist({ ...base, restDay: true, trained: true }).find((r) => r.key === "workout")?.done).toBe(true);
    expect(dayScore([])).toBe(0);
  });

  it("travel drops the gym, stands and supplements; Ramadan counts two meals", () => {
    const keys = checklist(withModes(base, { travel: true, ramadan: false })).map((r) => r.key);
    expect(keys).not.toContain("workout");
    expect(keys).not.toContain("stand");
    expect(keys).not.toContain("vitd");
    expect(keys).toContain("water");
    const two = { ...base, facts: { ...base.facts, meals: 2 } };
    expect(checklist(two).find((r) => r.key === "meals")?.done).toBe(false);
    expect(checklist(withModes(two, { travel: false, ramadan: true })).find((r) => r.key === "meals")?.done).toBe(true);
    expect(withModes(base, { travel: false, ramadan: false })).toBe(base);
  });

  it("counts meals done at the meals you eat, or when every meal is logged or skipped", () => {
    const meals = (m: number, skipped: number, goal?: number) =>
      checklist({ ...base, cfg: { ...base.cfg, mealsGoal: goal }, facts: { ...base.facts, meals: m, mealsSkipped: skipped } }).find((r) => r.key === "meals")?.done;
    expect(meals(2, 0, 2)).toBe(true);
    expect(meals(1, 0, 2)).toBe(false);
    expect(meals(1, 2)).toBe(true);
    expect(meals(0, 3)).toBe(true);
    expect(meals(0, 2, 1)).toBe(false);
    expect(checklist(withModes({ ...base, cfg: { ...base.cfg, mealsGoal: 1 }, facts: { ...base.facts, meals: 1 } }, { travel: false, ramadan: true })).find((r) => r.key === "meals")?.done).toBe(true);
  });
});

describe("today's order by the clock", () => {
  const rows = [
    item("note", "note"),
    item("water", "water"),
    item("gym", "workout"),
    item("sleep", "sleep"),
    item("weight", "weight", { done: true }),
    item("vitd", "supp", { part: "morning" }),
    item("mag", "supp", { part: "evening" }),
    item("walk", "habit", { time: "13:00" }),
    item("mood", "mood"),
  ];
  it("leads with the morning in the morning and drops done rows", () => {
    expect(todayOrder(rows, 8).map((i) => i.key)).toEqual(["sleep", "vitd", "water", "walk", "gym", "mag", "mood", "note"]);
  });
  it("puts the evening first at night, with what's left from earlier at the end", () => {
    expect(todayOrder(rows, 21).map((i) => i.key)).toEqual(["mag", "mood", "note", "water", "sleep", "vitd", "walk", "gym"]);
  });
  it("counts the small hours as evening", () => {
    expect(todayOrder(rows, 1)[0].key).toBe("mag");
  });
  it("files water and stands as all-day rows", () => {
    expect(slotOf(item("w", "water"))).toBe("any");
    expect(slotOf(item("s", "supp", { part: "evening" }))).toBe("evening");
  });
});

describe("habits that say when they happen", () => {
  it("files bedtime and wake-up habits by their name", () => {
    expect(habitPart("In bed by midnight")).toBe("evening");
    expect(habitPart("نوم قبل 12")).toBe("evening");
    expect(habitPart("Morning walk")).toBe("morning");
    expect(habitPart("10 minutes outside")).toBeUndefined();
  });
});
