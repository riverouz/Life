import { describe, expect, it } from "vitest";
import { buildMemoryArchiveHtml, decryptBackup, encryptBackup } from "./cryptoBackup";
import { unlockedItems } from "./duo/homeRoom";
import { parseJarNotes, pickRandomNote } from "./duo/jar";
import { buildPulsePattern, sanitizeBeats } from "./duo/pulse";

describe("Phase 6 engines", () => {
  it("encrypts and decrypts backup JSON with AES-GCM and rejects wrong passphrase", async () => {
    const plain = JSON.stringify({ hello: "life", n: 42 });
    const enc = await encryptBackup(plain, "secret-1234");
    expect(enc).not.toContain("hello");
    expect(await decryptBackup(enc, "secret-1234")).toBe(plain);
    await expect(decryptBackup(enc, "wrong-pass")).rejects.toThrow();
  });

  it("builds safe HTML keepsake memory archive", () => {
    const html = buildMemoryArchiveHtml({ title: "Us <3", date: "2026-12-25", summary: "1 note", notes: [{ day: "2026-12-25", text: "Hi & bye" }] });
    expect(html).toContain("&lt;3");
    expect(html).toContain("Hi &amp; bye");
  });

  it("computes unlocked Living Pea Home items from milestones", () => {
    expect(unlockedItems({ games: 0, posts: 0, goals: 0, days: 0 })).toEqual(["rug"]);
    expect(unlockedItems({ games: 3, posts: 20, goals: 1, days: 10 })).toContain("tea");
    expect(unlockedItems({ games: 3, posts: 20, goals: 1, days: 10 })).toContain("frames");
  });

  it("builds sanitized heartbeat pulse patterns and parses Love Jar notes", () => {
    expect(buildPulsePattern([100, 350, 700])).toEqual([90, 250, 90, 350, 90]);
    expect(sanitizeBeats([50, 5000, -1, 200])).toEqual([50, 200]);
    const notes = parseJarNotes(JSON.stringify([{ id: "1", body: "Miss you", by: "Me", at: "2026-12-25" }, { id: "", body: "" }]));
    expect(notes.length).toBe(1);
    expect(pickRandomNote(notes)?.body).toBe("Miss you");
  });
});
