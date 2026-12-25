import { afterEach, describe, expect, it, vi } from "vitest";
import { place, words } from "../../../supabase/functions/duo-push/words";
import { cakeScore, HALVES, LAYERS, layerScore, playable, slideAt, slides, stackOf } from "./cake";
import { ASKS, pack, points, quizGames, rightOnes, unpack } from "./know";
import { asksFor, BANK } from "./knowBank";
import { HAND, hugging, REST, step } from "./meet";
import { AWAY, isLate, isUp, nightOf, nightView, notesToOpen, wokeUp } from "./night";
import type { Cake, Game, Member, Night, Quiz, Reveal } from "./types";
import { nudgeHours, waitingFor } from "./waiting";

const HOUR = 3_600_000;
describe("both have Life open", () => {
  it("meets a hand with a hand, whoever was first", () => {
    const up = step(REST, "up", 1000);
    expect(up.send).toBe("hand");
    const theirs = step(REST, "hand", 1100).m;
    const back = step(theirs, "up", 2000);
    expect([back.send, back.clap, back.m.n]).toEqual(["clap", true, 1]);
    expect(step(up.m, "clap", 2050)).toMatchObject({ clap: true, m: { n: 1, mine: 0 } });
  });
  it("counts high fives in a row, and starts over after a while", () => {
    const one = step(step(REST, "hand", 0).m, "up", 500).m;
    const two = step(step(one, "hand", 2000).m, "up", 2500).m;
    expect(two.n).toBe(2);
    expect(step(step(two, "hand", 30_000).m, "up", 30_500).m.n).toBe(1);
  });
  it("is one high five when both hands go up in the same second", () => {
    const a = step(step(REST, "up", 0).m, "hand", 100);
    expect(a.clap).toBe(true);
    expect(step(a.m, "clap", 200)).toEqual({ m: a.m });
  });
  it("lets a hand that nobody met go down", () => {
    expect(step(step(REST, "hand", 0).m, "up", HAND + 1).send).toBe("hand");
  });
  it("hugs for as long as one of them holds", () => {
    const held = step(REST, "hug", 0).m;
    expect(hugging(held, 1000)).toBe(true);
    expect(hugging(step(held, "off", 1100).m, 1200)).toBe(false);
    expect(hugging(held, 60_000)).toBe(false);
  });
});

describe("a cake for a job", () => {
  it("slides the same for both, at the same five paces for every cake", () => {
    expect(slides(7)).toEqual(slides(7));
    for (const seed of [1, 2, 99]) expect(slides(seed).map((s) => s.secs)).toEqual(slides(5).map((s) => s.secs));
    expect(slides(3)).toHaveLength(LAYERS);
    expect(Math.abs(slideAt({ from: 1, secs: 2 }, 0.5))).toBeLessThan(1e-9);
  });
  it("puts each layer on the one below, and lets a miss slide off", () => {
    const s = stackOf([100, 50, (HALVES[1] + 5) * 10, -50, 0]);
    expect(s.map((l) => l.fell)).toEqual([false, false, true, false, false]);
    expect(s.map((l) => l.x)).toEqual([10, 15, 15 + HALVES[1] + 5, 10, 10]);
  });
  it("scores a straight cake highest and never below nothing", () => {
    expect(cakeScore([0, 0, 0, 0, 0])).toBe(25_000);
    expect(layerScore(-300)).toBe(layerScore(300));
    expect(layerScore(5000)).toBe(0);
  });
  it("is only for jobs that either could do and that aren't decided", () => {
    const j = { id: "photo", title: null, who: "both" as const, day: "2027-01-01", done: false, doneBy: null };
    const k = (done_at: string | null): Cake => ({ id: "k", job_id: "photo", seed: 1, mine: null, theirs: null, theirs_in: false, in_at: null, done_at, loser: null });
    expect(playable(j as never, [])).toBe(true);
    expect(playable(j as never, [k(null)])).toBe(true);
    expect(playable(j as never, [k("x")])).toBe(false);
    expect(playable({ ...j, done: true } as never, [])).toBe(false);
    expect(playable({ ...j, id: "dress" } as never, [])).toBe(false);
  });
});

describe("good night", () => {
  afterEach(() => vi.unstubAllGlobals());
  const at = (h: number, m = 0, d = 24) => new Date(2026, 11, d, h, m);
  const night = (p: Partial<Night>): Night => ({ night: "2026-12-23", seat: 1, bed_at: at(23, 0, 23).toISOString(), up_at: null, note_at: at(23, 0, 23).toISOString(), post_id: null, ...p });
  it("counts the hours after midnight to the evening before", () => {
    expect([at(23), at(1), at(11), at(12)].map(nightOf)).toEqual(["2026-12-24", "2026-12-23", "2026-12-23", "2026-12-24"]);
  });
  it("knows who slept from how long Life was left alone", () => {
    expect(isUp(at(3), 5 * HOUR)).toBe(false);
    expect(isUp(at(6), AWAY)).toBe(true);
    expect(isUp(at(6), HOUR)).toBe(false);
    expect(isUp(at(12), 0)).toBe(true);
    expect(isUp(at(22), 9 * HOUR)).toBe(false);
  });
  it("offers good night from nine until they've slept", () => {
    expect([isLate(at(20), false), isLate(at(21), true), isLate(at(2), false), isLate(at(8), false), isLate(at(8), true)]).toEqual([false, true, true, true, false]);
  });
  it("stays up once it woke up, also after Life was opened again", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    expect(wokeUp(at(8))).toBe(false);
    kept.set("life-up", "2026-12-23");
    expect(wokeUp(at(8))).toBe(true);
    expect(wokeUp(at(23))).toBe(false);
  });
  it("says who is in bed and which notes wait", () => {
    expect(nightView([night({}), night({ seat: 0, note_at: null })], 0, at(1))).toEqual({ night: "2026-12-23", mine: true, theirs: true, left: false, waits: true });
    expect(nightView([night({ up_at: "x" })], 0, at(7)).theirs).toBe(false);
    expect(nightView([night({})], 0, at(14)).theirs).toBe(false);
  });
  it("opens theirs, once, and not what was written a moment ago", () => {
    expect(notesToOpen([night({})], 0, at(7))).toHaveLength(1);
    expect(notesToOpen([night({})], 1, at(7))).toHaveLength(0);
    expect(notesToOpen([night({ post_id: "p" })], 0, at(7))).toHaveLength(0);
    expect(notesToOpen([night({ note_at: at(6).toISOString() })], 0, at(7))).toHaveLength(0);
  });
});

describe("nothing left hanging", () => {
  const now = Date.parse("2026-12-24T12:00:00Z"), ago = (h: number) => new Date(now - h * HOUR).toISOString();
  const r = (p: Partial<Reveal>): Reveal => ({ id: "r", kind: "meal", day: "2026-12-24", slot: "lunch", done: ["you"], opened_at: null, created_at: ago(3), ...p });
  const g = (id: string, h: number, moves = 2) => ({ id, kind: "four", moves, moved_at: ago(h) }) as Game;
  const seen = () => false;
  it("shows what waited longest, and an eaten plate before anything", () => {
    const s = { me: "me", reveals: [r({}), r({ id: "e", slot: "dinner", created_at: ago(13), eaten_at: ago(1) })], cakes: [] };
    expect(waitingFor(s, [g("g", 5), g("new", 5, 0)], now, { seen }).map((x) => x.k)).toEqual(["eaten", "game", "plate"]);
    expect(waitingFor(s, [], now, { seen: () => true, on: { day: "2026-12-24", slot: "lunch" } })).toEqual([]);
  });
  it("leaves out my own plate, a fresh move and a plate about to be eaten", () => {
    expect(waitingFor({ me: "me", reveals: [r({ done: ["me"] }), r({ id: "x", created_at: ago(12.1) })], cakes: [] }, [g("g", 0.5)], now, { seen })).toEqual([]);
  });
  it("only rings while people are up", () => {
    expect(nudgeHours("07:00", "23:00")).toEqual([600, 1260]);
    expect(nudgeHours("11:00", "01:00")).toEqual([720, 1260]);
    expect(nudgeHours("06:00", "21:00")).toEqual([600, 1170]);
  });
});

describe("who knows who", () => {
  it("has a full bank with four different answers each, in both languages", () => {
    expect(BANK.length % ASKS).toBe(0);
    for (const q of BANK) for (const i of [0, 1]) expect(new Set(q.is.map((x) => x[i])).size).toBe(4);
    expect(new Set(BANK.map((q) => q.en)).size).toBe(BANK.length);
  });
  it("asks everything once before anything comes back", () => {
    const all = Array.from({ length: BANK.length / ASKS }, (_, n) => asksFor("couple", n)).flat();
    expect(new Set(all).size).toBe(BANK.length);
    expect(asksFor("couple", 3)).toEqual(asksFor("couple", 3));
  });
  it("gives a point for each right guess", () => {
    const a = unpack("012301|112003")!, b = unpack("112200|022300")!;
    expect(rightOnes(a, b)).toEqual([true, true, true, false, true, false]);
    expect([points(a, b), points(b, a)]).toEqual([4, 4]);
    expect(pack(a)).toBe("012301|112003");
    expect([unpack("01230|112003"), unpack("012341|112003"), unpack(null)]).toEqual([null, null, null]);
  });
  it("stands among the games", () => {
    const m = [{ user_id: "a", seat: 0 }, { user_id: "b", seat: 1 }] as Member[];
    const q: Quiz = { id: "q", n: 0, by: 1, created_at: "1", mine: "x", theirs: null, theirs_in: false, in_at: "2", done_at: null, winner: null };
    expect(quizGames([q], m)[0]).toMatchObject({ kind: "know", first: "b", moves: 1, moved_at: "2", over_at: null });
    expect(quizGames([{ ...q, done_at: "3", winner: 0 }], m)[0]).toMatchObject({ winner: "a", over_at: "3" });
  });
});

describe("what the pushes say", () => {
  const say = (kind: string, info = {}, role = "bride", lang = "ar") => words({ kind, info, lang, from: "سارة", role });
  it("has words of its own for every new one, in both languages", () => {
    const list: [string, object][] = [["night", { note: true }], ["night", {}], ["night_read", {}], ["cake_in", { job: "x" }], ["cake_over", { job: "x", you: "won" }], ["cake_over", { you: "lost" }], ["cake_over", { you: "level" }], ["poke", { game: "know" }], ["nudge", { what: "plate", slot: "lunch" }], ["nudge", { what: "cake" }], ["nudge", { what: "game", game: "four" }]];
    for (const lang of ["ar", "en"]) {
      const all = list.map(([k, i]) => say(k, i, "bride", lang).body);
      expect(new Set(all).size).toBe(all.length);
      expect(all.join()).not.toMatch(/undefined|Something new|جديد يخصّكما/);
    }
  });
  it("never passes a nudge off as the partner's words", () => {
    expect(say("nudge", { what: "cake" }).title).toBe("Life");
    expect(say("poke", { game: "four" }).title).toBe("سارة");
    expect(say("night", {}, "groom").body).toContain("يتمنى");
    expect(say("night", { note: true }).body).toContain("تصبح على خير");
  });
  it("lands where it belongs, on an address the phones accept", () => {
    const ok = /^\/\?go=[a-z]{2,10}(&[a-z]=[A-Za-z0-9-]{1,40})?$/, id = "11111111-2222-3333-4444-555555555555";
    const all = [place("night", null), place("night_read", null), place("cake_in", id, undefined, { id: "photo" }), place("cake_over", id, undefined, { id: `j-${id}` }), place("nudge", id, undefined, { what: "plate" }), place("nudge", id, undefined, { what: "cake", id: "photo" }), place("nudge", id, "know", { what: "game" }), place("poke", id, "four")];
    expect(all).toEqual(["/?go=night", "/?go=chat", "/?go=cake&r=photo", `/?go=cake&r=j-${id}`, `/?go=reveal&r=${id}`, "/?go=cake&r=photo", "/?go=game&g=know", "/?go=game&g=four"]);
    for (const x of all) expect(x).toMatch(ok);
    expect(place("cake_in", id, undefined, { id: "a b&c" })).toBe("/?go=jobs");
  });
});
