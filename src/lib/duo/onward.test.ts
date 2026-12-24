import { describe, expect, it } from "vitest";
import { place, words } from "../../../supabase/functions/duo-push/words";
import { addDays } from "../dates";
import { EMOJI } from "../emoji";
import { goesAt, sevenOn, waitingLetters, whens } from "./letters";
import { HOUSE, houseOf, markOf, yearsOn } from "./marks";
import { missionFor, MISSIONS } from "./mission";
import { ideasLeft, KINDS, kindOf } from "./things";
import type { LaterNote, Thing, ThingList, Vote } from "./types";
import { asleepIn, isOpen, nextPiece, PIECES, piecesFor, SLOTS, type PieceId } from "./wear";
import { peasPick, votesFor } from "./vote";

const ARABIC = /[\u0600-\u06ff]/, WRONG = /[\u06f0-\u06f9\u0660-\u0669پچژگی]/;

describe("clothes", () => {
  const ids = Object.keys(PIECES) as PieceId[];
  it("have names the database takes and names in both languages", () => {
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]{1,20}$/);
      expect(PIECES[id].name[0]).toMatch(/^[A-Z]/);
      expect(PIECES[id].name[1]).toMatch(ARABIC);
      expect(PIECES[id].name[1]).not.toMatch(WRONG);
    }
    for (const s of SLOTS) expect(piecesFor(s).length).toBeGreaterThan(2);
  });
  it("open with flowers, the wedding coming close, and the trip", () => {
    const have = { flowers: 5, daysLeft: 40, trip: false, both: 6 };
    expect([isOpen(5, have), isOpen(6, have), isOpen("wedding", have), isOpen("wedding", { ...have, daysLeft: -3 }), isOpen("trip", have), isOpen("two", have), isOpen("two", { ...have, both: 7 })]).toEqual([true, false, false, true, false, false, true]);
    const all = nextPiece({ flowers: 9999, daysLeft: 0, trip: true, both: 7 });
    expect([all.open, all.next, all.more]).toEqual([ids.length, null, 0]);
    const none = nextPiece({ flowers: 0, daysLeft: 400, trip: false, both: 0 });
    expect(none.next && PIECES[none.next].need).toBe(none.more);
  });
  it("swap the hat for a nightcap in bed and leave the rest on", () => {
    expect(asleepIn({ hat: "cap", face: "shades", neck: "scarf" })).toEqual({ hat: "nightcap", face: undefined, neck: "scarf" });
  });
});

describe("quick votes", () => {
  const v = (id: string, p: Partial<Vote> = {}): Vote => ({ id, seat: 0, title: "x", options: [{ t: "a" }, { t: "b" }, { t: "c" }], mine: 0, theirs: 2, theirs_in: true, created_at: "2026-12-01", done_at: null, ...p });
  it("are settled the same way on both phones, always by one of the two picks, and not always the same one", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const id = `${i}f8d-${i * 7}`, a = peasPick(v(id)), b = peasPick(v(id, { mine: 2, theirs: 0 }));
      expect(a).toBe(b);
      expect([0, 2]).toContain(a);
      seen.add(a);
    }
    expect(seen.size).toBe(2);
  });
  it("ask for the oldest one still waiting for me", () => {
    const list = [v("a", { mine: null, created_at: "2026-12-03" }), v("b", { mine: null, created_at: "2026-12-02" }), v("c"), v("d", { mine: null, done_at: "x", created_at: "2026-11-01" })];
    expect(votesFor(list)?.id).toBe("b");
    expect(votesFor([v("c")])).toBeUndefined();
  });
});

describe("messages for later", () => {
  const l = (id: string, at: string | null): LaterNote => ({ id, body: id, at, created_at: "2026-12-01T00:00:00Z" });
  it("wait for their own time or the wedding morning, the soonest first", () => {
    const now = sevenOn("2026-12-24").getTime();
    const list = [l("wedding", null), l("gone", new Date(now - 1000).toISOString()), l("soon", new Date(now + 1000).toISOString())];
    expect(waitingLetters(list, "2027-02-20", now).map((x) => x.id)).toEqual(["soon", "wedding"]);
    expect(waitingLetters(list, null, now).map((x) => x.id)).toEqual(["soon", "wedding"]);
    expect(goesAt(l("w", null), "2027-02-20")?.getHours()).toBe(7);
  });
  it("offer only moments that are still ahead", () => {
    const of = (t: string, w: string | null) => whens(t, w).map((x) => x.k);
    expect(of("2026-12-24", "2027-02-20")).toEqual(["tomorrow", "wedding", "year", "own"]);
    expect(of("2027-02-20", "2027-02-20")).toEqual(["tomorrow", "year", "own"]);
    expect(of("2028-03-01", "2027-02-20")).toEqual(["tomorrow", "own"]);
    expect(of("2026-12-24", null)).toEqual(["tomorrow", "own"]);
    expect(whens("2028-02-01", "2028-02-29").find((x) => x.k === "year")?.at?.getMonth()).toBe(2);
  });
});

describe("after the wedding", () => {
  const w = "2027-01-31";
  it("marks the days worth marking and stays quiet on the others", () => {
    expect(markOf(w, w)?.k).toBe("days.wed");
    expect(markOf("2027-02-28", w)?.k).toBe("mark.month"); // February has no 31st
    expect(markOf(addDays(w, 100), w)?.k).toBe("mark.100");
    expect(markOf(yearsOn(w, 1), w)?.k).toBe("mark.year1");
    expect(markOf(yearsOn(w, 7), w)).toEqual({ k: "mark.year", n: 7 });
    expect(markOf(addDays(w, 3), w)).toBeNull();
    expect(markOf(w, null)).toBeNull();
  });
  it("builds the house up and never takes a part away", () => {
    let last = 0;
    for (let d = 0; d <= 400; d++) {
      const n = houseOf(d).size;
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(last).toBe(Object.keys(HOUSE).length);
    expect(houseOf(-5).size).toBe(0);
  });
});

describe("the day's small thing for two", () => {
  it("is the same for both, and comes round only after all the others", () => {
    const days = Array.from({ length: MISSIONS.length * 6 }, (_, i) => missionFor("couple", addDays("2026-12-24", i)).id);
    for (let i = 1; i < days.length; i++) expect(days[i]).not.toBe(days[i - 1]);
    for (const m of MISSIONS) expect(days.filter((d) => d === m.id).length).toBeGreaterThanOrEqual(5);
    expect(missionFor("couple", "2027-01-05").id).toBe(missionFor("couple", "2027-01-05").id);
  });
});

describe("the lists for the home and the trip", () => {
  it("have ideas in both languages and never one that is on the list", () => {
    for (const list of Object.keys(KINDS) as ThingList[]) for (const k of KINDS[list]) {
      for (const x of [k.name, ...k.ideas]) {
        expect(x[1]).toMatch(ARABIC);
        expect(x[1]).not.toMatch(WRONG);
      }
      for (const lang of [0, 1]) if (k.ideas.length) expect(ideasLeft(k, [{ title: k.ideas[0][lang] } as Thing])).toHaveLength(k.ideas.length - 1);
      expect(kindOf(list, k.id)).toBe(k);
    }
    expect(kindOf("home", "nonsense")).toBe(KINDS.home.at(-1));
  });
});

describe("emoji", () => {
  it("stand in one group each, with no gaps or letters", () => {
    const all = EMOJI.flatMap((g) => g.all);
    expect(all.length).toBeGreaterThan(250);
    expect(new Set(all).size).toBe(all.length);
    for (const e of all) expect(e).toMatch(/^(\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f|\u20e3|[0-9#*])+$/u);
  });
});

describe("what these pushes say", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  it("in both languages, and where a tap leads", () => {
    const list: [string, object][] = [["dress", {}], ["vote_new", { title: "x" }], ["vote_in", { title: "x" }], ["vote_over", { title: "x", same: true }], ["vote_over", { title: "x", same: false }]];
    for (const lang of ["ar", "en"]) for (const role of ["bride", "groom"]) {
      const all = list.map(([kind, info]) => words({ kind, info, lang, role, from: "سارة" }).body);
      expect(new Set(all).size).toBe(all.length);
      expect(all.join()).not.toMatch(/undefined|Something new|جديد يخصّكما/);
    }
    expect([place("dress", null), place("vote_new", id), place("vote_over", null)]).toEqual(["/?go=wear", `/?go=vote&r=${id}`, "/?go=vote"]);
  });
});
