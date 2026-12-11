import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageHeader } from "../ui";
import { CountUp } from "./CountUp";
import { TitleSequence } from "./TitleSequence";

describe("cinematic scenes", () => {
  it("a scene shows the tab, the big number with its tail, the line under it and Saqr", () => {
    const html = renderToStaticMarkup(
      <PageHeader title="Workout" figure={2} figureTail="/3" unit="gym days this week" scene="workout" mood="focus" chapterNo={3} />,
    );
    expect(html).toContain('data-scene="workout"');
    expect(html).toContain("<h1");
    expect(html).toContain("Workout");
    expect(html).toContain(">2<");
    expect(html).toContain("/3");
    expect(html).toContain("gym days this week");
    expect(html).toContain(">03<");
    expect(html).toContain("falcon-focus");
  });
  it("without a number the title itself is the hero, and Saqr stays off stage", () => {
    const html = renderToStaticMarkup(<PageHeader title="Settings" noGear scene="settings" />);
    expect(html).toContain("scene-title");
    expect(html).toContain("Settings");
    expect(html).not.toContain("falcon");
    expect(html).not.toContain('href="/settings"');
  });
  it("text figures (an emoji, a dash) are not painted gold", () => {
    const html = renderToStaticMarkup(<PageHeader title="Care" figure="🙂" unit="today's mood" />);
    expect(html).toContain("🙂");
    expect(html).not.toMatch(/reel gold-text/);
  });
  it("counters render their final value on the server", () => {
    expect(renderToStaticMarkup(<CountUp value={7.5} decimals={1} />)).toContain(">7.5<");
    expect(renderToStaticMarkup(<CountUp value={106} from={133} />)).toContain(">106<");
  });
  it("opening titles never render on the server", () => {
    expect(renderToStaticMarkup(<TitleSequence left={106} today="2026-12-12" unit="days to the wedding" />)).toBe("");
  });
});
