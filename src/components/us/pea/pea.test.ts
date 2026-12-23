import { describe, expect, it } from "vitest";
import { EMPTY } from "@/lib/duo/types";
import type { State } from "@/lib/duo/store";
import { newsBetween } from "./moments";
import { FACES, MOVES, Pea, type MoveName } from "./pea";
import { KEYS } from "./pose";
import { Dish, Duet, type Moment } from "./shows";

const sound = (p: Pea) => KEYS.every((k) => Number.isFinite(p.pose[k]) && Math.abs(p.pose[k]) < 400);
const box = { cx: 0, cy: 90, w: 300, h: 200 };

describe("the two of them", () => {
  it("stay in one piece through every feeling, gesture and a slow phone", () => {
    for (const dt of [1 / 120, 1 / 60, 0.05]) {
      for (const f of FACES) {
        const p = new Pea("bride");
        p.setFace(f);
        for (let t = 0; t < 4; t += dt) p.step(dt);
        expect(sound(p), `${f} at ${dt}`).toBe(true);
        expect(p.air.length).toBeLessThanOrEqual(90);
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
  it("each face looks different from every other", () => {
    const looks = FACES.map((f) => { const p = new Pea("bride", { face: f }); p.settle(); return KEYS.map((k) => p.pose[k].toFixed(1)).join(); });
    expect(new Set(looks).size).toBe(FACES.length);
  });
  it("laugh when tickled, get dizzy, and let go of a finger", () => {
    const p = new Pea("bride");
    expect(p.press(0, 70)).toBe("poke");
    p.drag(200, 40); p.step(0.016);
    p.release();
    expect(p.press(0, 70)).toBe("poke");
    expect(p.press(0, 70)).toBe("tickle");
    expect(p.now).toBe("laugh");
    for (let i = 0; i < 4; i++) p.press(5, 60);
    expect(p.press(5, 60)).toBe("dizzy");
    p.release();
    for (let i = 0; i < 300; i++) p.step(0.016);
    expect(sound(p)).toBe(true);
    expect(Math.hypot(p.pose.px, p.pose.py, p.pose.pz)).toBeLessThan(0.5);
  });
  it("find their places again after anything they do together", () => {
    const all: Moment[] = ["message", "photo", "here", "typing", "plate", "open", "goal", "poke", "win", "lose", "game", "hello", "answer", "party"];
    for (const m of all) for (const rope of [null, { pull: 0.4, run: false }]) {
      const d = new Duet("bride", "groom", box);
      d.setRope(rope);
      d.moment(m, "groom");
      for (let i = 0; i < 700; i++) d.step(0.016, 1);
      expect(sound(d.L) && sound(d.R), m).toBe(true);
      expect(d.R.pose.x - d.L.pose.x, m).toBeGreaterThan(80);
    }
  });
  it("nod off when nobody touches the phone and wake at a touch", () => {
    const d = new Duet("bride", "groom", box);
    for (let i = 0; i < 400; i++) d.step(0.016, 80);
    expect([d.L.face, d.R.face]).toEqual(["sleep", "sleep"]);
    d.attend([0, 80, 0], 1);
    d.step(0.016, 0);
    expect([d.L.face, d.R.face]).toEqual(["calm", "calm"]);
  });
  it("keep the lid on a covered dish and take it off once", () => {
    const d = new Dish("bride", "bride", "sat", box);
    for (let i = 0; i < 300; i++) { d.step(0.016); if (i % 50 === 0) d.touch(40, 30); }
    expect(sound(d.pea)).toBe(true);
    d.set("open");
    for (let i = 0; i < 200; i++) d.step(0.016);
    expect(sound(d.pea)).toBe(true);
    expect(d.pea.pose.y).toBeLessThan(60);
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
