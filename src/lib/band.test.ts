import { describe, expect, it } from "vitest";
import { bandPart, greetingKey, t, weddingFace } from "./i18n";

describe("band part of day", () => {
  it("follows the clock, with late starting at 10pm", () => {
    expect(bandPart(4)).toBe("late");
    expect(bandPart(5)).toBe("morning");
    expect(bandPart(11)).toBe("morning");
    expect(bandPart(12)).toBe("afternoon");
    expect(bandPart(16)).toBe("afternoon");
    expect(bandPart(17)).toBe("evening");
    expect(bandPart(21)).toBe("evening");
    expect(bandPart(22)).toBe("late");
    expect(bandPart(23)).toBe("late");
    expect(greetingKey(22)).toBe("greet.late");
    expect(greetingKey(17)).toBe("greet.evening");
  });
});

describe("wedding face", () => {
  it("keeps the day count and only changes the small line", () => {
    expect(weddingFace(106)).toEqual({ kicker: "wedding.kicker", headline: "wedding.days", n: 106 });
    expect(weddingFace(30)).toEqual({ kicker: "wedding.month", headline: "wedding.days", n: 30 });
    expect(weddingFace(8)).toEqual({ kicker: "wedding.month", headline: "wedding.days", n: 8 });
    expect(weddingFace(7)).toEqual({ kicker: "wedding.week", headline: "wedding.days", n: 7 });
    expect(weddingFace(2)).toEqual({ kicker: "wedding.week", headline: "wedding.days", n: 2 });
    expect(weddingFace(1)).toEqual({ kicker: "wedding.tomorrow", headline: "wedding.one" });
    expect(weddingFace(0).kicker).toBe("wedding.today");
    expect(weddingFace(-3).kicker).toBe("wedding.married");
  });

  it("says the welcome line in both languages", () => {
    expect(t("en", "away.welcome")).toBe("Welcome back. Today counts again.");
    expect(t("ar", "away.welcome")).toBe("أهلاً بعودتك. اليوم يُحسب.");
    expect(t("en", "wedding.month")).toBe("A month to go.");
    expect(t("ar", "wedding.month")).toBe("بقي شهر.");
    expect(t("en", "wedding.week")).toBe("This week.");
    expect(t("ar", "wedding.week")).toBe("هذا الأسبوع.");
  });
});
