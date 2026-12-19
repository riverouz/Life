import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { countWords, hasCopy, isolateSigned, quote, t } from "./i18n";
import { BADGES } from "./badges";
import { PATTERNS } from "./breathe";
import { BRIDE_STEPS, DRINKS, GROOM_STEPS, STRETCHES } from "./care";
import { COUNT_UNITS, MILESTONES } from "./journey";
import { MEASURES } from "./measures";
import { ACCESSORIES } from "./prefs";
import { JOURNAL_TAGS } from "./report";
import { SOUNDS } from "./sounds";

// Screens build these keys at run time, so the type checker can't see a missing one.
const keys: string[] = [
  ...BADGES.flatMap((b) => [`badge.${b.id}`, `badge.${b.id}.how`]),
  ...Object.keys(PATTERNS).map((id) => `breathe.${id}`),
  ...DRINKS.map((d) => `drink.${d}`),
  ...STRETCHES.map((s) => `stretch.${s.id}`),
  ...GROOM_STEPS.map((s) => `groom.s.${s.id}`),
  ...BRIDE_STEPS.map((s) => `groom.s.${s.id}`),
  ...COUNT_UNITS.filter((u) => u !== "days").map((u) => `hero.unit.${u}`),
  ...MILESTONES.flatMap((m) => [`ms.${m}.t`, `ms.${m}.b`]),
  ...MEASURES.map((m) => `measure.${m}`),
  ...ACCESSORIES.map((a) => `hat.${a}`),
  ...JOURNAL_TAGS.map((x) => `tag.${x}`),
  ...SOUNDS.map((s) => `snd.${s.id}`),
  ...[1, 2, 3, 4, 5].map((v) => `energy.${v}`),
  ...[0, 1, 2, 3].map((v) => `dance.lvl${v}`),
  ...[1, 2, 3, 4, 5, 6].flatMap((n) => [`reframe.q${n}`, `reframe.a${n}`]),
  ...[0, 1, 2, 3, 4, 5, 6].map((v) => `line.${v}`),
  ...["ahead", "on", "close", "behind", "early"].map((v) => `pace.v.${v}`),
  ...["say.run", "say.dayDone", "say.dayDoneRun", "say.dayDoneNight", "hello.fresh"],
  ...["build", "shape", "taper"].flatMap((p) => [`phase.${p}`, `phase.${p}.body`]),
];

describe("keys built at run time", () => {
  it.each(keys)("%s has English and Arabic", (k) => {
    expect(hasCopy(k)).toBe(true);
  });

  it("a missing key falls back instead of crashing", () => {
    expect(t("ar", "no.such.key" as never)).toBe("no.such.key");
  });
});

describe("Arabic text", () => {
  // Read the source so every string is checked, including ones no test renders.
  const files = ["src/lib/i18n.ts", "src/lib/challenge.ts", "src/lib/tips.ts"].map((f) => readFileSync(f, "utf8"));

  it("uses Western digits, like the dates and numbers on screen", () => {
    for (const f of files) expect(f).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("uses Arabic letters, not the Persian ی and ک", () => {
    for (const f of files) expect(f).not.toMatch(/[یک]/);
  });
});

describe("quote", () => {
  it("uses each language's marks", () => {
    expect(quote("hi", "en")).toBe("“hi”");
    expect(quote("هلا", "ar")).toBe("«هلا»");
  });
});

describe("counting words", () => {
  it("English says 1 day, not 1 days", () => {
    expect(countWords("1 days", "en")).toBe("1 day");
    expect(countWords("0 of 1 days", "en")).toBe("0 of 1 day");
    expect(countWords("21 days, 11 weeks", "en")).toBe("21 days, 11 weeks");
    expect(countWords("1.1 hours", "en")).toBe("1.1 hours");
    expect(countWords("1 walks ticked", "en")).toBe("1 walk ticked");
    expect(countWords("1 cravings beaten", "en")).toBe("1 craving beaten");
    expect(t("en", "wedding.when", { weeks: 1, days: 1, date: "x" })).toBe("1 week, 1 day · x");
  });
  it("Arabic takes the plural from 3 to 10 and the singular otherwise", () => {
    expect(countWords("5 يوم", "ar")).toBe("5 أيام");
    expect(countWords("14 أيام", "ar")).toBe("14 يومًا");
    expect(countWords("7.5 ساعات", "ar")).toBe("7.5 ساعة");
    expect(countWords("8 ساعة", "ar")).toBe("8 ساعات");
    expect(countWords("3 دقائق", "ar")).toBe("3 دقائق");
    expect(countWords("12 مرات", "ar")).toBe("12 مرة");
    expect(countWords("4 مشيات", "ar")).toBe("4 نزهات");
    expect(countWords("1 مشيات", "ar")).toBe("1 نزهة");
    expect(countWords("6 جلسات", "ar")).toBe("6 جلسات");
    expect(countWords("12 جلسات", "ar")).toBe("12 جلسة");
    // A grouped number like 1,005 is left as written, not read as 5.
    expect(countWords("1,005 خطوة", "ar")).toBe("1,005 خطوة");
    expect(t("ar", "wedding.when", { weeks: 15, days: 4, date: "x" })).toBe("15 أسبوعًا و4 أيام · x");
  });
  it("leaves longer words alone", () => {
    expect(countWords("5 يومين", "ar")).toBe("5 يومين");
    expect(countWords("4 صورها", "ar")).toBe("4 صورها");
  });
});

describe("hero units count with the big number", () => {
  it("weeks and Fridays", () => {
    expect(countWords("8 أسبوع للعرس", "ar")).toBe("8 أسابيع للعرس");
    expect(countWords("15 أسبوع للعرس", "ar")).toBe("15 أسبوعًا للعرس");
    expect(countWords("4 جمعة باقية قبله", "ar")).toBe("4 جُمع باقية قبله");
    expect(countWords("1 Fridays left before it", "en")).toBe("1 Friday left before it");
  });
});

describe("signed numbers in Arabic", () => {
  it("keep their sign on the left", () => {
    expect(t("ar", "wedding.lost", { n: 3 })).toBe("⁦−3⁩ كغم حتى الآن");
    expect(t("ar", "report.weightVal", { n: "-1.2" })).toBe("⁦-1.2⁩ كغم");
    expect(t("en", "wedding.lost", { n: 3 })).toBe("−3 kg so far");
  });
  it("leave ranges and plain numbers alone", () => {
    expect(isolateSigned("2-3 مرات")).toBe("2-3 مرات");
    expect(isolateSigned("75 كغم")).toBe("75 كغم");
  });
});
