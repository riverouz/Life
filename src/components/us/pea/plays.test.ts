import { describe, expect, it } from "vitest";
import { GUESTS } from "@/lib/duo/build";
import { Crowd } from "./crowd";
import { KEYS } from "./draw";
import { Ending } from "./ending";
import type { Pea } from "./pea";
import type { Duet, Place } from "./shows";
import { Thieves } from "./thieves";

const sound = (p: Pea) => KEYS.every((k) => Number.isFinite(p.pose[k]) && Math.abs(p.pose[k]) < 700);
const run = (d: Duet, secs: number, look?: (t: number) => void, dt = 1 / 60) => { for (let t = 0; t < secs; t += dt) { d.step(dt, 1); look?.(t); if (!sound(d.L) || !sound(d.R)) throw new Error(`fell apart at ${t}`); } };
const box = [0, 0, 390, 440] as const;

describe("between the plates", () => {
  const at: Place = { mid: 195, ground: 182, apart: 148, size: 0.7 };
  const bites = (t: Thieves) => (t as unknown as { bites: { x: number; up: boolean }[] }).bites;
  it("nobody takes a bite while the lids are on", () => {
    const t = new Thieves("bride", "groom", box, at);
    t.down = "bride";
    run(t, 60, () => expect(bites(t)).toHaveLength(0));
  });
  it("each goes for the other one's plate and comes back to the corner", () => {
    const t = new Thieves("bride", "groom", box, at);
    t.down = "bride"; t.open = true;
    t.steal(t.L); run(t, 1.6);
    expect(bites(t)).toMatchObject([{ up: false }]);
    expect(bites(t)[0].x).toBeLessThan(195);
    run(t, 6);
    const seen = new Set<string>();
    run(t, 120, () => bites(t).forEach((b) => seen.add(`${b.up}${b.x < 195}`)));
    expect([...seen].sort()).toEqual(["falsetrue", "truefalse"]);
  });
});

describe("the end of a game", () => {
  const at: Place = { mid: 195, ground: 414, apart: 78, size: 1.5 };
  it("the winner takes the middle, the loser sulks beside them", () => {
    for (const won of ["bride", "groom"] as const) {
      const e = new Ending("bride", "groom", box, at);
      e.won = won; e.start(); run(e, 7);
      const w = e.pea(won), l = e.other(w);
      expect(Math.abs(w.pose.x - 195)).toBeLessThan(Math.abs(l.pose.x - 195));
      expect(w.pose.size).toBeGreaterThan(l.pose.size);
      expect(l.now).toBe("grumpy");
    }
  });
  it("a kiss clears the loser's cloud for a while", () => {
    const e = new Ending("bride", "groom", box, at);
    e.won = "bride"; e.start(); run(e, 7); e.makeUp(); run(e, 3.2);
    expect(e.R.now).toBe("love");
    run(e, 12);
    expect(e.R.pose.x).toBeGreaterThan(280);
  });
  it("holds together through a long wait, level games and lost ones on a slow phone", () => {
    for (const [won, both] of [["groom", null], [null, null], [null, true], [null, false]] as const) {
      const e = new Ending("groom", "bride", box, at);
      e.won = won; e.both = both; e.start(); run(e, 90, undefined, 0.05);
    }
  });
});

describe("the guests", () => {
  it("only cheer when there's a reason, and rest again", () => {
    const c = new Crowd([0, 214, 390, 146]);
    c.set(GUESTS, () => false, false);
    for (let i = 0; i < 30; i++) c.step(1 / 60);
    expect(c.busy).toBe(false);
    c.cheer(); expect(c.busy).toBe(true);
    for (let i = 0; i < 60 * 4; i++) c.step(1 / 60);
    expect(c.busy).toBe(false);
  });
  it("never stops on the day itself", () => {
    const c = new Crowd([0, 214, 390, 146]);
    c.set(GUESTS, () => false, true);
    let busy = 0;
    for (let i = 0; i < 60 * 10; i++) { c.step(1 / 60); busy += Number(c.busy); }
    expect(busy).toBeGreaterThan(300);
  });
});
