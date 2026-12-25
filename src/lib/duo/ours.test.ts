import { describe, expect, it } from "vitest";
import { isFace } from "@/components/us/pea/pea";
import { LONGEST } from "./lines";
import { factsOf, nextOurs, OURS, oursOf } from "./ours";
import { readyText, titleOf, whatOf } from "./stories";
import type { Member, Strip, Thing } from "./types";

const v = { him: "محمد", her: "سارة", days: 92, left: 14, on: "2027-03-27", to: "Istanbul", home: "Washing machine", pack: "Neck pillow" };
const member = (role: "bride" | "groom", name: string) => ({ role, name }) as Member;
const two = [member("groom", " Ali "), member("bride", "Noor")];
const thing = (list: Thing["list"], title: string, over: Partial<Thing> = {}) => ({ id: title, list, title, note: null, kind: null, who: null, day: null, done_at: null, done_by: null, at: "", ...over }) as Thing;

describe("stories about the two", () => {
  it("fill every gap in both languages, with lines that fit a bubble in either mouth", () => {
    expect(new Set(OURS.map((o) => o.id)).size).toBe(OURS.length);
    for (const o of OURS) {
      const s = oursOf({ s: o.id, v })!;
      expect(s, o.id).toBeTruthy();
      expect(s.scenes).toHaveLength(4);
      for (const lang of ["en", "ar"] as const) {
        const all = [titleOf(s, lang), ...s.scenes.flatMap((x) => [whatOf(x, lang), ...(x.note ? [x.note[lang === "ar" ? 1 : 0]] : [])])];
        for (const t of all) { expect(t).not.toMatch(/[{}]|undefined|NaN/); expect(t).not.toMatch(/[—–]|\.\.\./); expect(t.length, t).toBeLessThanOrEqual(84); }
        for (const x of s.scenes) {
          expect(new Set(x.say.map((r) => r[1])).size).toBe(4);
          for (const r of x.say) for (const her of [true, false]) {
            const t = readyText(r, lang, her);
            expect(isFace(r[0]), r[0]).toBe(true);
            expect(t.length, t).toBeLessThanOrEqual(LONGEST);
            expect(/[\u0600-\u06ff]/.test(t), t).toBe(lang === "ar");
            expect(t).not.toMatch(/[—–{}]|\.\.\./);
          }
        }
      }
      // A gap a story uses is one it asks for.
      const used = new Set(JSON.stringify([o.title, o.scenes]).match(/\{\w+\}/g)?.map((g) => g.slice(1, -1).replace("ten", "on")) ?? []);
      for (const k of used) expect(["him", "her", ...o.needs], `${o.id} ${k}`).toContain(k);
    }
  });
  it("counts the way Arabic does", () => {
    const say = (id: string, days: number) => { const s = oursOf({ s: id, v: { ...v, days } })!; return [titleOf(s, "ar"), whatOf(s.scenes[0], "ar")]; };
    expect(say("days", 92)).toEqual(["قبل الزفاف بـ92 يومًا", "بقي على الزفاف 92 يومًا. تقول سارة إن الوقت كثير."]);
    expect(say("days", 5)[1]).toContain("5 أيام");
    expect(say("days", 2)).toEqual(["قبل الزفاف بيومين", "بقي على الزفاف يومان. تقول سارة إن الوقت كثير."]);
    expect(titleOf(oursOf({ s: "list", v: { ...v, left: 3 } })!, "ar")).toBe("بقي 3 أمور");
    expect(oursOf({ s: "ten", v })!.scenes[0].note).toEqual(["27 March 2037", "27 آذار 2037"]);
  });
  it("read nothing out of what isn't one", () => {
    for (const bad of [null, undefined, { s: "nope", v }, { s: "met", v: {} }, { s: "flight", v: { him: "a", her: "b" } }, { s: "days", v: { ...v, days: "9" } }, { s: "day", v: { ...v, on: "soon" } }, { s: "met", v: null }]) expect(oursOf(bad as Strip["about"])).toBeNull();
    const long = oursOf({ s: "home", v: { ...v, home: "x".repeat(300), him: "{her}«»" } })!;
    expect(whatOf(long.scenes[0], "en").length).toBeLessThan(90);
    expect(whatOf(long.scenes[1], "en")).not.toMatch(/[{}]/);
  });
  it("use only what Life holds, and nothing somebody would rather keep out of a joke", () => {
    const s = { couple: { id: "c", wedding_on: "2027-03-27", trip_to: "Rome" }, members: two, things: [thing("home", "Sofa", { done_at: "x" }), thing("home", "Kettle"), thing("pack", "Medicine", { kind: "care" }), thing("pack", "Passports", { kind: "papers" }), thing("pack", "Camera", { kind: "tech" })] };
    expect(factsOf(s, 7, "2026-12-25")).toEqual({ him: "Ali", her: "Noor", on: "2027-03-27", days: 92, left: 7, to: "Rome", home: "Kettle", pack: "Camera" });
    expect(factsOf({ ...s, things: s.things.slice(2, 4) }, 0, "2027-04-01")).toEqual({ him: "Ali", her: "Noor", on: "2027-03-27", to: "Rome" });
    expect(factsOf({ ...s, members: two.slice(0, 1) }, 0, "2026-12-25")).toBeNull();
  });
  it("come one after the other, and the oldest again once all have been told", () => {
    const f = factsOf({ couple: { id: "c", wedding_on: "2027-03-27", trip_to: null }, members: two, things: [] }, 5, "2026-12-25");
    const told: Pick<Strip, "about" | "created_at">[] = [], ids: string[] = [];
    for (let i = 0; i < 8; i++) { const n = nextOurs(f, told)!; expect(oursOf(n)).toBeTruthy(); expect(JSON.stringify(n).length).toBeLessThan(500); ids.push(n.s); told.unshift({ about: n, created_at: `2026-12-25T0${i}:00:00Z` }); }
    expect(ids).toEqual(["days", "met", "day", "minis", "list", "eggs", "ten", "days"]);
    expect(nextOurs(null, [])).toBeNull();
  });
});
