import { describe, expect, it } from "vitest";
import { EMPTY } from "@/lib/duo/types";
import type { State } from "@/lib/duo/store";
import { deform, KEYS, outline, REST } from "./draw";
import { newsBetween } from "./moments";
import { FACES, LOOKS, MOVES, Pea, type MoveName } from "./pea";
import { Duet, type Moment, type Place } from "./shows";

const sound = (p: Pea) => KEYS.every((k) => Number.isFinite(p.pose[k]) && Math.abs(p.pose[k]) < 600);
const box = [0, 0, 390, 300] as const, at: Place = { mid: 195, ground: 260, apart: 63 };

describe("the two of them", () => {
  it("are the original drawing when nothing moves them", () => {
    const [s] = outline("M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z");
    expect(s.m).toEqual([-46, -54]);
    expect(s.c.map((c) => c[2]).filter((_, i) => i % 2)).toEqual([[0, -130], [46, -54], [0, -10], [-46, -54]]);
    for (const c of s.c) for (const v of c) { const [x, y] = deform(REST, v, [0, -70]); expect(x).toBeCloseTo(v[0], 9); expect(y).toBeCloseTo(v[1], 9); }
  });
  it("breathe, shift and blink while nothing happens", () => {
    const p = new Pea("bride"), tall: number[] = [], roll: number[] = [];
    let blinks = 0, shut = false;
    for (let i = 0; i < 60 * 20; i++) { p.step(1 / 60); tall.push(p.pose.squash); roll.push(p.pose.roll); const now = p.lids[0] < 0.4; if (now && !shut) blinks++; shut = now; }
    expect(Math.max(...tall) - Math.min(...tall)).toBeGreaterThan(0.03);
    expect(Math.max(...roll) - Math.min(...roll)).toBeGreaterThan(0.05);
    expect(blinks).toBeGreaterThan(3);
  });
  it("stay in one piece through every feeling, gesture and a slow phone", () => {
    for (const dt of [1 / 120, 1 / 60, 0.05]) {
      for (const f of FACES) {
        const p = new Pea("bride");
        p.setFace(f);
        for (let t = 0; t < 4; t += dt) p.step(dt);
        expect(sound(p), `${f} at ${dt}`).toBe(true);
        expect([p.eyes, p.mouthKind], f).toEqual([LOOKS[f].eyes, LOOKS[f].mouth]);
        expect(p.air.length).toBeLessThanOrEqual(80);
      }
      for (const m of Object.keys(MOVES) as MoveName[]) {
        const p = new Pea("groom");
        p.do(m);
        for (let t = 0; t < 4; t += dt) p.step(dt);
        expect(sound(p), `${m} at ${dt}`).toBe(true);
        expect(p.pose.y, m).toBe(0);
      }
    }
  });
  it("laugh when tickled, get dizzy, and let go of a finger", () => {
    const p = new Pea("bride");
    expect(p.press(0, -70)).toBe("poke");
    p.drag(200, 40); p.step(0.016);
    p.release();
    expect(p.press(0, -70)).toBe("poke");
    expect(p.press(0, -70)).toBe("tickle");
    expect(p.now).toBe("laugh");
    for (let i = 0; i < 4; i++) p.press(5, -60);
    expect(p.press(5, -60)).toBe("dizzy");
    p.release();
    for (let i = 0; i < 300; i++) p.step(0.016);
    expect(sound(p)).toBe(true);
    expect(Math.hypot(p.pose.px, p.pose.py)).toBeLessThan(0.5);
  });
  it("find their places again after anything they do together", () => {
    const all: Moment[] = ["message", "photo", "here", "typing", "plate", "open", "goal", "poke", "win", "lose", "game", "hello", "answer", "party"];
    for (const m of all) for (const rope of [null, { pull: 0.4, run: false }]) {
      const d = new Duet("bride", "groom", box, at);
      d.setRope(rope);
      d.moment(m, "groom");
      for (let i = 0; i < 700; i++) d.step(0.016, 1);
      expect(sound(d.L) && sound(d.R), m).toBe(true);
      expect(d.R.pose.x - d.L.pose.x, m).toBeGreaterThan(80);
    }
  });
  it("nod off when nobody touches the phone and wake at a touch", () => {
    const d = new Duet("bride", "groom", box, at);
    for (let i = 0; i < 400; i++) d.step(0.016, 80);
    expect([d.L.now, d.R.now]).toEqual(["sleep", "sleep"]);
    d.attend([195, 80], 1);
    d.step(0.016, 0);
    expect([d.L.now, d.R.now]).toEqual(["calm", "calm"]);
  });
});

describe("what counts as news", () => {
  const now = Date.parse("2026-12-23T12:00:00Z"), at = (s: number) => new Date(now - s * 1000).toISOString();
  const base = (p: Partial<State>): State => ({
    ...EMPTY, phase: "paired", me: "me", online: true, here: { on: false, typing: false, place: null }, couple: { id: "c", wedding_on: null },
    members: [{ user_id: "me", seat: 0, name: "a", role: "groom", lang: "ar", share: {}, seen_at: "" }, { user_id: "you", seat: 1, name: "b", role: "bride", lang: "ar", share: {}, seen_at: "" }],
    posts: [{ id: "old", author: "me", kind: "text", body: "x", photo: null, meta: {}, reply_to: null, created_at: at(900), gone_at: null }], ...p,
  });
  const say = (kind: "text" | "photo", s: number) => ({ id: kind + s, author: "you", kind, body: null, photo: null, meta: {}, reply_to: null, created_at: at(s), gone_at: null });
  it("a new message or photo, but not old ones read late", () => {
    const a = base({});
    expect(newsBetween(a, base({ posts: [...a.posts, say("text", 3)] }), now)).toEqual(["message", "you"]);
    expect(newsBetween(a, base({ posts: [...a.posts, say("photo", 3)] }), now)).toEqual(["photo", "you"]);
    expect(newsBetween(a, base({ posts: [...a.posts, say("text", 4000)] }), now)).toBeNull();
    expect(newsBetween(a, a, now)).toBeNull();
  });
  it("a sealed plate, then both open", () => {
    const r = { id: "r", kind: "meal" as const, day: "2026-12-23", slot: "lunch", done: ["you"], opened_at: null, created_at: at(2) };
    const a = base({}), b = base({ posts: a.posts, reveals: [r] });
    expect(newsBetween(a, b, now)).toEqual(["plate", "you"]);
    expect(newsBetween(b, base({ posts: a.posts, reveals: [{ ...r, done: ["you", "me"], opened_at: at(0) }] }), now)).toEqual(["open", null]);
  });
  it("a game won, and the other one opening the app", () => {
    const g = { id: "g", kind: "four" as const, seed: 1, first: "me", moves: 7, over_at: null, winner: null, created_at: at(90), moved_at: at(1) };
    const a = base({ games: [g] });
    expect(newsBetween(a, { ...a, games: [{ ...g, over_at: at(0), winner: "you" }] }, now)).toEqual(["win", "you"]);
    expect(newsBetween(a, { ...a, here: { on: true, typing: false, place: null } }, now)).toEqual(["here", "you"]);
  });
});
