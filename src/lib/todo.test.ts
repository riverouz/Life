import { describe, expect, it } from "vitest";
import { isLate, splitTodos, type TodoBase } from "./todo";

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
