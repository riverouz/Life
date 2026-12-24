import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "./db";
import { sendPlates } from "./plates";

const { rpc, state } = vi.hoisted(() => ({ rpc: vi.fn(), state: { phase: "paired", me: "me", members: [], reveals: [], parts: [] } }));
vi.mock("./duo/store", () => ({ peekDuo: () => state, refresh: () => {}, upload: async () => "path" }));
vi.mock("./duo/client", () => {
  class DuoError extends Error { constructor(public code: string) { super(code); } }
  return { DuoError, rpc };
});
const { DuoError } = await import("./duo/client");

const photo = (id: string, day: string, tag: string) => db.photos.put({ id, kind: "meal", day, tag, blob: new Blob(["x"]), at: "2026-12-24T20:00:00.000Z", plate: "send" });
const left = async () => (await db.photos.toArray()).filter((p) => p.plate === "send").map((p) => p.id);

describe("meal photos that wait for a signal", () => {
  beforeEach(async () => {
    await db.photos.clear();
    rpc.mockReset().mockResolvedValue({ opened_at: null });
  });
  it("sends last evening's dinner after midnight, under its own day", async () => {
    await photo("a", "2026-12-24", "dinner");
    await sendPlates("2026-12-25");
    expect(rpc).toHaveBeenCalledWith("reveal_put", expect.objectContaining({ p_day: "2026-12-24", p_slot: "dinner" }));
    expect(await left()).toEqual([]);
  });
  it("isn't held up by one the server refuses", async () => {
    await photo("a", "2026-12-24", "lunch");
    await photo("b", "2026-12-25", "lunch");
    rpc.mockRejectedValueOnce(new DuoError("bad_day"));
    await sendPlates("2026-12-25");
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(await left()).toEqual([]);
  });
  it("keeps them all when there is no signal", async () => {
    await photo("a", "2026-12-24", "lunch");
    await photo("b", "2026-12-25", "lunch");
    rpc.mockRejectedValue(new DuoError("offline"));
    await sendPlates("2026-12-25");
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(await left()).toEqual(["a", "b"]);
  });
});
