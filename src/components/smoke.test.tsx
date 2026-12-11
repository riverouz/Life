import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FeastCard, IraqiDishes, PortionGuide } from "./care/Food";
import { TipStrip } from "./care/Tip";
import { NervesCard } from "./care/Wedding";
import { GroundingCard } from "./care/Worry";
import { ITEMS as WHATS_NEW_ITEMS } from "./today/WhatsNew";
import { hasCopy } from "@/lib/i18n";
import { BodyScanCard } from "./care/BodyScan";
import { ReframeCard } from "./care/Reframe";
import { PostureCard } from "./care/Posture";
import { FlightPath } from "./history/FlightPath";
import { PhaseCard } from "./workout/PhaseCard";
import { Welcome } from "./today/Welcome";
import { DEFAULT_SETTINGS } from "@/lib/actions";
import { DEFAULT_PREFS } from "@/lib/prefs";
import { t as tr, type Key } from "@/lib/i18n";
import { CARDS } from "./care/CareScreen";
import { HomeHero } from "./today/HomeHero";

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
      expect(html).toContain("Saqr&#x27;s tip");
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
      renderToStaticMarkup(<PortionGuide />),
      renderToStaticMarkup(<IraqiDishes />),
      renderToStaticMarkup(<NervesCard left={10} />),
      renderToStaticMarkup(<GroundingCard />),
      renderToStaticMarkup(<BodyScanCard />),
      renderToStaticMarkup(<ReframeCard />),
      renderToStaticMarkup(<PostureCard today="2026-12-11" />),
    ]) {
      expect(html.length).toBeGreaterThan(100);
      expect(html).not.toMatch(/(feast|nerves|portion|dish|ground|scan|reframe|posture)\.[a-z]/);
    }
  });
  it("welcome opens on the hello step", () => {
    const html = renderToStaticMarkup(
      <Welcome settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", updatedAt: "", dirty: 0 }} prefs={DEFAULT_PREFS} today="2026-12-11" />,
    );
    expect(html).toContain("Hi, I&#x27;m Saqr.");
    expect(html).toContain("27 March 2027");
    expect(html).not.toMatch(/wel\.[a-z]/);
  });
  it("every Care card has a name for the show and hide list", () => {
    for (const list of Object.values(CARDS)) {
      for (const c of list) {
        for (const lang of ["en", "ar"] as const) expect(tr(lang, `careCard.${c.id}` as Key)).toBeTruthy();
      }
    }
  });
  it("every what's new item has words in both languages", () => {
    for (const item of WHATS_NEW_ITEMS) {
      expect(hasCopy(`new.${item.key}`) && hasCopy(`new.${item.key}.sub`), item.key).toBe(true);
    }
  });
  it("the hero renders with the countdown, the Hijri date and a summer water line", () => {
    const html = renderToStaticMarkup(
      <HomeHero
        settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", updatedAt: "", dirty: 0 }}
        prefs={DEFAULT_PREFS}
        today="2026-07-15"
        hour={14}
        score={0.4}
        latestKg={90}
        greeting="Good afternoon"
        dateLabel="Wednesday, 15 July"
        ring={null}
        sleep={7}
        water={1}
      />,
    );
    expect(html).toContain("Good afternoon");
    expect(html).toContain(" · ");
    expect(html).toContain("Summer heat");
    expect(html).not.toMatch(/(hero|nudge|plan|wedding)\.[a-z]/);
  });
});
