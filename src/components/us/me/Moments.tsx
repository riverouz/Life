"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { journeyStoryId } from "@/lib/bigDay";
import { heavyStretch } from "@/lib/care";
import { addDays, daysBetween, DEFAULT_TZ, type Day } from "@/lib/dates";
import { useDraft } from "@/lib/drafts";
import { markSeen, putEntry, updatePrefs } from "@/lib/entries";
import { ramadanPhase } from "@/lib/hijri";
import { useCheckins, useEntries, usePrefs, useSettings } from "@/lib/hooks";
import { quote } from "@/lib/i18n";
import { milestoneId, weddingYearStarting } from "@/lib/journey";
import { useI18n } from "@/lib/useI18n";
import { Safe } from "../../Safe";
import { setSegment } from "../../Segments";
import { LettersOpen } from "../../today/LettersOpen";
import { MilestoneOverlay } from "../../today/MilestoneOverlay";
import { WeddingDayCard } from "../../today/WeddingDay";
import { WeddingMorningStory } from "../../care/JourneyStory";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { Icon } from "../../Icon";
import type { Us } from "../useUs";

/** What only a few days in the year have to say, one at a time. On every other day this is nothing. */
export function Moments({ us }: { us: Us }) {
  const { today } = us;
  const settings = useSettings(), prefs = usePrefs(), checkins = useCheckins(), promises = useEntries("promise"), router = useRouter();
  const { t, lang } = useI18n();
  const [text, setText] = useDraft("new-year"), [shut, setShut] = useState(false);
  if (!settings || !checkins || !promises) return null;
  const wedding = us.wedding ?? settings.weddingDate, left = daysBetween(today, wedding);
  const note = (tone: string, face: Face, title: string, sub: string | null, foot: ReactNode) => (
    <section className={`q-ask k-note st-paper ${tone}`} data-paper><Bean role={us.myRole} face={face} size={92} bust touch act={{ key: title, do: "wave" }} /><div><h2 className="u-h2">{title}</h2>{sub && <small>{sub}</small>}</div><div className="q-yes">{foot}</div></section>
  );
  const two = (yes: string, no: string, act: (ok: boolean) => void) => <><button type="button" className="u-btn u-btn-sm" onClick={() => { vibrate("done"); act(true); }}>{yes}</button><button type="button" className="u-btn u-btn-sm k-soft" onClick={() => { vibrate("tap"); act(false); }}>{no}</button></>;

  let one: ReactNode = null;
  const r = ramadanPhase(today), on = r?.phase !== "eid", rid = r ? `ramadan-${on ? "on" : "off"}-${r.year}` : "";
  const year = weddingYearStarting(today, wedding), pid = `promise-${year}`, kept = promises.find((e) => e.id === pid)?.data.text as string | undefined;
  if (left === 0) one = <Safe name="WeddingDay"><WeddingDayCard tz={settings.timezone || DEFAULT_TZ} /></Safe>;
  else if (r && on !== prefs.ramadan && !prefs.seen.includes(rid)) {
    const title = r.phase === "soon" ? t("rm.soon", { n: r.inDays }) : r.phase === "during" ? t("rm.during", { n: r.day }) : t("rm.eid");
    one = note("m-night", on ? "happy" : "laugh", title, on ? t("rm.offer") : left > 0 ? t("rm.eidBody", { n: left }) : t("rm.eidBodyNow"),
      two(t(on ? "rm.switchOn" : "rm.switchOff"), t(on ? "rm.notNow" : "rm.keep"), (ok) => { if (ok) void updatePrefs({ ramadan: on }); void markSeen(rid); }));
  } else if (year) {
    const keep = () => { const v = text.trim().slice(0, 120); if (v) { vibrate("done"); void putEntry({ id: pid, kind: "promise", day: today, data: { text: v } }); } };
    one = note("u-sun", kept ? "love" : "laugh", String(year), t("ny.line", { n: left }), kept ? <p className="k-kept"><small>{t("ny.yours")}</small><b dir="auto">{quote(kept, lang)}</b></p> : (
      <form className="k-one" onSubmit={(e) => { e.preventDefault(); keep(); }}><input dir={text ? "auto" : undefined} maxLength={120} value={text} placeholder={t("ny.ask")} aria-label={t("ny.ask")} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && text) { e.preventDefault(); setText(""); } }} /><button type="submit" className="u-round u-go" aria-label={t("ny.keep")} disabled={!text.trim()}><Icon name="check" className="size-7" /></button></form>
    ));
  } else if (heavyStretch(checkins.moods, today, addDays) && !shut && !quiet(today)) {
    one = note("u-skybg", "sad", t("heavy.title"), t("heavy.body"), two(t("heavy.try"), t("heavy.later"), (ok) => { try { localStorage.setItem(`life-heavy-${today}`, "1"); } catch {} setShut(true); if (ok) { setSegment("plan", "calm"); router.push("/plan"); } }));
  }
  const cheered = prefs.seen.includes(milestoneId(0));
  return (
    <>
      <MilestoneOverlay left={left} prefs={prefs} ready wedding={wedding} />
      {left === 0 && <><Safe name="WeddingMorningStory"><WeddingMorningStory today={today} wedding={wedding} ready={cheered} /></Safe><Safe name="LettersOpen"><LettersOpen prefs={prefs} wedding={wedding} ready={cheered && prefs.seen.includes(journeyStoryId(wedding))} /></Safe></>}
      {one}
    </>
  );
}
const quiet = (today: Day) => { try { return localStorage.getItem(`life-heavy-${today}`) === "1"; } catch { return false; } };
