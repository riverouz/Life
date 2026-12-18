import { describe, expect, it } from "vitest";
import { readShareLink, shareLink } from "./shareLink";

describe("the countdown link for someone else", () => {
  it("round-trips the date, title and plan, Arabic included", () => {
    const url = shareLink({ d: "2027-03-27", n: "محمد و سارة", l: "ar", p: [["17:30", "الصور"], ["19:00", "الحفلة"]] });
    expect(url.startsWith("https://life-habits.vercel.app/w.html#c=")).toBe(true);
    expect(readShareLink(url)).toEqual({ d: "2027-03-27", n: "محمد و سارة", l: "ar", p: [["17:30", "الصور"], ["19:00", "الحفلة"]] });
  });
  it("carries nothing but the countdown fields", () => {
    const sneaky = { d: "2027-03-27", l: "en", p: [], weight: 91, mood: 2 } as never;
    const back = readShareLink(shareLink(sneaky))!;
    expect(Object.keys(back).sort()).toEqual(["d", "l", "p"]);
  });
  it("drops bad rows and refuses a bad date", () => {
    expect(readShareLink(shareLink({ d: "2027-03-27", l: "en", p: [["7pm", "x"], ["19:00", " "], ["20:00", "Dinner"]] }))?.p).toEqual([["20:00", "Dinner"]]);
    expect(() => shareLink({ d: "27/03/2027" as never, l: "en", p: [] })).toThrow();
    expect(readShareLink("https://life-habits.vercel.app/w.html#c=%%%")).toBeNull();
  });
});
