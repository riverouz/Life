import { describe, expect, it } from "vitest";
import { hasCopy, t } from "./i18n";
import { BADGES } from "./badges";
import { PATTERNS } from "./breathe";
import { DRINKS, GROOM_STEPS, STRETCHES } from "./care";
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
  ...COUNT_UNITS.filter((u) => u !== "days").map((u) => `hero.unit.${u}`),
  ...MILESTONES.flatMap((m) => [`ms.${m}.t`, `ms.${m}.b`]),
  ...MEASURES.map((m) => `measure.${m}`),
  ...ACCESSORIES.map((a) => `hat.${a}`),
  ...JOURNAL_TAGS.map((x) => `tag.${x}`),
  ...SOUNDS.map((s) => `snd.${s.id}`),
  ...[1, 2, 3, 4, 5].map((v) => `energy.${v}`),
  ...[0, 1, 2, 3].map((v) => `dance.lvl${v}`),
  ...[0, 1, 2, 3, 4, 5, 6].map((v) => `line.${v}`),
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
