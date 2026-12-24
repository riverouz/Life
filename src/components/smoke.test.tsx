import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FeastCard } from "./care/Food";
import { FoodPage } from "./care/FoodPage";
import { TipStrip } from "./care/Tip";
import { NervesCard } from "./care/Wedding";
import { GroundingCard } from "./care/Worry";
import { Bean, FACES } from "./us/Bean";
import { BodyScanCard } from "./care/BodyScan";
import { ReframeCard } from "./care/Reframe";
import { PostureCard } from "./care/Posture";
import { FlightPath } from "./history/FlightPath";
import { PhaseCard } from "./workout/PhaseCard";
import { t as tr, type Key } from "@/lib/i18n";
import { CARDS, PLAN_TABS } from "./care/CareScreen";
import { ToolList } from "./ToolList";
import { PaceCard } from "./history/PaceCard";
import { WeightChart } from "./weight/WeightChart";

// Server-renders small cards that take plain props, to catch crashes and missing copy.
describe("cards render", () => {
  it("training phase card for every phase", () => {
    for (const left of [106, 40, 10, 0, -5]) {
      const html = renderToStaticMarkup(<PhaseCard left={left} />);
      expect(html).toContain("Training plan");
      expect(html).not.toContain("phase.");
    }
  });
  it("tip strip for every tab", () => {
    for (const tab of ["fuel", "mind", "sleep", "groom"] as const) {
      const html = renderToStaticMarkup(<TipStrip tab={tab} today="2026-12-11" />);
      expect(html).toContain("Tip");
    }
  });
  it("flight path from start to the wedding", () => {
    const html = renderToStaticMarkup(<FlightPath start="2026-12-01" wedding="2027-03-27" today="2026-12-11" />);
    expect(html).toContain("Day 11 of 116");
    expect(html).not.toContain("flight.");
    expect(renderToStaticMarkup(<FlightPath start="2027-03-27" wedding="2027-03-27" today="2026-12-11" />)).toBe("");
  });
  it("food and groom cards", () => {
    for (const html of [
      renderToStaticMarkup(<FeastCard today="2026-12-11" />),
      renderToStaticMarkup(<FoodPage />),
      renderToStaticMarkup(<NervesCard left={10} />),
      renderToStaticMarkup(<GroundingCard />),
      renderToStaticMarkup(<BodyScanCard />),
      renderToStaticMarkup(<ReframeCard />),
      renderToStaticMarkup(<PostureCard today="2026-12-11" />),
    ]) {
      expect(html.length).toBeGreaterThan(100);
      expect(html).not.toMatch(/(feast|nerves|portion|dish|mpd|fast|ground|scan|reframe|posture)\.[a-z]/);
    }
  });
  it("both characters can make every face", () => {
    for (const role of ["groom", "bride"] as const) {
      const drawn = FACES.map((face) => renderToStaticMarkup(<Bean role={role} face={face} title={face} />));
      expect(new Set(drawn).size).toBe(FACES.length);
      for (const html of drawn) expect(html).not.toContain("NaN");
    }
  });
  it("every Plan tab has a name in both languages and at least one card", () => {
    for (const tab of PLAN_TABS) {
      for (const lang of ["en", "ar"] as const) expect(tr(lang, `pTab.${tab}` as Key)).toBeTruthy();
      expect(CARDS[tab].length).toBeGreaterThan(0);
    }
  });
  it("Plan folds the wedding into rows with names in both languages", () => {
    for (const tab of ["wedding"] as const) {
      for (const c of CARDS[tab]) {
        expect(c.title, c.id).toBeTruthy();
        for (const lang of ["en", "ar"] as const) expect(tr(lang, c.title!), c.id).not.toBe(c.title);
      }
    }
    const html = renderToStaticMarkup(<ToolList tools={[{ id: "a", emoji: "🫧", title: "Breathe", render: () => null }]} />);
    expect(html).toContain("tool-row");
    expect(html).toContain("Breathe");
  });
  it("the wedding pace card renders a verdict, the weight line and both bars", () => {
    const html = renderToStaticMarkup(
      <PaceCard
        pace={{ verdict: "on", weight: { currentKg: 93.6, goalKg: 85, projectedKg: 85.4, goalOn: null, status: "on", reached: false }, sleep: { frac: 0.8, level: "good" }, habits: { frac: 0.6, level: "ok" } }}
        points={[{ day: "2026-12-01", kg: 95, avg: 95 }, { day: "2026-12-10", kg: 94, avg: 93.6 }]}
        startKg={100}
        start="2026-09-01"
        wedding="2027-06-01"
      />,
    );
    expect(html).toContain("On pace");
    expect(html).toContain("85.4");
    expect(html).toContain("pace-chart");
    expect(html).not.toMatch(/pace\.[a-z]/);
  });
  it("weight chart draws every point and labels the goal", () => {
    const points = [
      { day: "2026-10-01", kg: 97, avg: 97 },
      { day: "2026-11-20", kg: 95, avg: 95.4 },
      { day: "2026-12-10", kg: 94, avg: 94.2 },
    ];
    const html = renderToStaticMarkup(<WeightChart points={points} from="2026-11-15" goalKg={85} />);
    expect(html).toContain("Goal 85");
    expect((html.match(/<circle/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain("clipPath");
  });
});
