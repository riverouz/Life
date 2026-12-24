import { describe, expect, it } from "vitest";
import { HOLD, movesWithLive, postLive, reactLive, readMove, readPost, withLive } from "./live";
import type { Game, Move, Post } from "./types";

const ID = "00000000-0000-4000-8000-000000000001", GAME = "00000000-0000-4000-8000-0000000000aa", now = 1_800_000_000_000;
const row = (id: string, more: Partial<Post> = {}): Post => ({ id, author: "me", kind: "text", body: "x", photo: null, meta: {}, reply_to: null, created_at: new Date(now).toISOString(), gone_at: null, ...more });
const game = { id: GAME, kind: "four", over_at: null } as Game;
const move = (n: number, live?: number): Move => ({ game_id: GAME, n, user_id: "you", move: { c: 1 }, at: "", ...(live === undefined ? {} : { live }) });

describe("what runs ahead of the server", () => {
  it("sends words and stickers ahead, nothing with a file", () => {
    expect(postLive(row(ID))).toMatchObject({ id: ID, body: "x" });
    expect(postLive(row(ID, { kind: "photo" }))).toBeNull();
    expect(postLive(row(ID, { kind: "voice" }))).toBeNull();
  });
  it("reads a message, and nothing that isn't one", () => {
    const sent = { ...postLive(row(ID, { reply_to: GAME }))! };
    expect(readPost(sent, "you", now)).toMatchObject({ id: ID, author: "you", body: "x", reply_to: GAME, live: now });
    for (const bad of [{ id: "1" }, { kind: "photo" }, { kind: "reveal" }, { body: "" }, { body: 4 }, { body: "y".repeat(2001) }]) expect(readPost({ ...sent, ...bad }, "you", now)).toBeNull();
    expect(readPost({ ...sent, meta: [1], reply: "nope" }, "you", now)).toMatchObject({ meta: {}, reply_to: null });
  });
  it("gives way to the server's own row, and goes away when there never was one", () => {
    const live = row(ID, { author: "you", live: now });
    expect(withLive([row("a")], [live], now + 500).map((p) => p.id)).toEqual(["a", ID]);
    expect(withLive([row("a"), row(ID, { author: "you" })], [live], now + 500)).toHaveLength(2);
    expect(withLive([row("a")], [live], now + HOLD + 1).map((p) => p.id)).toEqual(["a"]);
    expect(withLive([row("a")], [row("mine", { waiting: true })], now + HOLD * 9)).toHaveLength(2);
  });
  it("takes only the next move of a game that is on, and never one of the server's", () => {
    const say = { game: GAME, n: 1, move: { c: 3 } };
    expect(readMove(say, "you", [game], [move(0)], now)).toMatchObject({ n: 1, user_id: "you", live: now });
    expect(readMove({ ...say, n: 2 }, "you", [game], [move(0)], now)).toBeNull();
    expect(readMove(say, "you", [{ ...game, over_at: "x" }], [move(0)], now)).toBeNull();
    expect(readMove({ ...say, move: { sys: "guess" } }, "you", [game], [move(0)], now)).toBeNull();
    expect(readMove({ ...say, game: "other" }, "you", [game], [move(0)], now)).toBeNull();
    expect(movesWithLive([move(0)], [move(1, now)], now + 10)).toHaveLength(2);
    expect(movesWithLive([move(1), move(0)], [move(1, now)], now + 10)).toHaveLength(2);
    expect(movesWithLive([move(0)], [move(1, now)], now + HOLD + 1)).toHaveLength(1);
  });
  it("puts a heart on, changes it and takes it off", () => {
    const one = reactLive({ post: ID, face: "love" }, "you", []);
    expect(one).toEqual([{ post_id: ID, user_id: "you", face: "love" }]);
    expect(reactLive({ post: ID, face: "😂" }, "you", one)).toHaveLength(1);
    expect(reactLive({ post: ID, face: null }, "you", one)).toEqual([]);
    expect(reactLive({ post: ID, face: "x".repeat(17) }, "you", one)).toEqual([]);
  });
});
