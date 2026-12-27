"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { addDays, daysBetween, localDay } from "@/lib/dates";
import { countForm } from "@/lib/duo/copy";
import { show } from "@/lib/duo/overlay";
import { partOf24 } from "@/lib/duo/now";
import { occasionOf } from "@/lib/hijri";
import { useDayCheckin, useEntries, useImported, usePrefs } from "@/lib/hooks";
import { onInput, type InputEvent } from "@/lib/inputReaction";
import { numberShows } from "@/lib/i18n";
import { readinessOf } from "@/lib/readiness";
import { withViewTransition } from "@/lib/viewTransition";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, isFace, type Face } from "../Bean";
import { useMyDay, useSeries } from "../health/data";
import { MOOD_FACES } from "../health/Tiles";
import { unread } from "../news";
import { tripState, daysToTrip } from "../onward/Things";
import { useNight, type Us } from "../useUs";

/** Sleek Horizon Studio header (~76px) replacing the tall empty-sky banner; expands to the full Couple Hill on tap. */
export function CompactHero({
  us,
  hour,
  expanded,
  onToggleExpand,
  fullScene,
}: {
  us: Us;
  hour: number | null;
  expanded: boolean;
  onToggleExpand: () => void;
  fullScene: ReactNode;
}) {
  const { s, w, me, today, wedding, myRole, theirRole, lang } = us;
  const ar = lang === "ar";
  const part = partOf24(hour ?? 12);
  const left = wedding ? daysBetween(today, wedding) : null;
  const trip = tripState(us);
  const away = left !== null && left < 0 && trip.left !== null && trip.left > 0 ? trip.left : null;
  const count = away ?? (left === null ? null : Math.abs(left));
  const label =
    away !== null
      ? daysToTrip(us, away)
      : left === null
        ? ""
        : left === 0
          ? w("days.today")
          : w(`${left < 0 ? "wed" : "days"}.${lang === "en" ? (count === 1 ? "one" : "many") : countForm(count ?? 0)}`);

  const day = useMyDay(today);
  const checkin = useDayCheckin(today);
  const watchToday = useImported(today);
  const energies = useEntries("energy");
  const prefs = usePrefs();
  const series = useSeries(today);
  const sleepGoal = prefs.goals.sleep ?? 7.5;
  const energyToday = Number(energies?.find((e) => e.day === today)?.data.level) || null;
  const rhrVals = series ? [...series.heart.entries()].filter(([d]) => d < today && d >= addDays(today, -14)).map(([, v]) => v) : [];
  const rhrBase = rhrVals.length >= 3 ? rhrVals.reduce((a, b) => a + b, 0) / rhrVals.length : null;
  const readiness = readinessOf({
    sleepHours: checkin?.sleep ?? null,
    sleepGoal,
    deepMin: watchToday?.deep ?? null,
    remMin: watchToday?.rem ?? null,
    rhrToday: series?.heart.get(today) ?? watchToday?.resting ?? null,
    rhrBaseline: rhrBase,
    mood: checkin?.mood ?? null,
    energy: energyToday,
  });

  const [reaction, setReaction] = useState<{ key: number; kind: InputEvent["kind"]; face?: Face } | null>(null);
  useEffect(() => {
    let seq = 0;
    return onInput((ev) => {
      const f = ev.face && isFace(ev.face) ? ev.face : ev.kind === "flow" ? "star" : ev.kind === "habit" || ev.kind === "workout" ? "laugh" : "happy";
      setReaction({ key: ++seq, kind: ev.kind, face: f });
    });
  }, []);

  const night = useNight(us);
  const waiting = unread(us);
  const last = [...s.posts].reverse().find((p) => p.author !== s.me && !p.gone_at && !p.meta.night && ["text", "photo", "sticker", "voice"].includes(p.kind));
  const fresh = waiting > 0 ? last : undefined;
  const late = hour !== null && (hour >= 22 || hour < 5);

  const moodFace: Face = checkin?.mood ? MOOD_FACES[checkin.mood - 1] : "happy";
  const myFace: Face = reaction?.face ?? (night?.mine ? "sleep" : moodFace);
  const theirFace: Face = night?.theirs && !s.here.on ? "sleep" : fresh ? "happy" : late && !s.here.on ? "sleep" : "calm";
  const quiet = s.posts.at(-1)?.created_at && localDay(s.posts.at(-1)!.created_at) !== today;

  const doneRatio = day ? Math.round(((day.rings[0].v + day.rings[1].v + day.rings[2].v) / 3) * 100) : 0;
  const clampedPct = Math.min(100, Math.max(0, doneRatio));
  const isRamadan = occasionOf(today) === "ramadan" || prefs.ramadan;

  const headline =
    count !== null
      ? `${numberShows(count, lang) && count !== 0 ? `${count} ` : ""}${label}`
      : (me?.name || (ar ? "اليوم" : "Today"));

  const toggle = () => {
    vibrate("tick");
    withViewTransition(onToggleExpand);
  };

  return (
    <>
      <div className="st-sticky-bar" aria-hidden={false}>
        <button className="st-pill" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <b className="u-num">{clampedPct}%</b>
          <small>{ar ? "اليوم" : "Today"}</small>
        </button>
        {count !== null && (
          <span className="u-grow" style={{ textAlign: "center" }}>
            <b className="u-num">{count}</b> <small>{label}</small>
          </span>
        )}
        <button className="st-pill-btn" type="button" aria-label={ar ? "بحث" : "Search"} onClick={() => { vibrate("tap"); show({ k: "search" }); }}>
          <Icon name="search" className="size-5" />
        </button>
      </div>

      {expanded ? (
        <div className="st-hero-wrap" data-part={part}>
          {fullScene}
          <button type="button" className="st-pill st-collapse-pill" onClick={toggle}>
            <Icon name="up" className="size-4" />
            <span>{ar ? "تصغير" : "Compact"}</span>
          </button>
        </div>
      ) : (
        <header className="st-horizon" data-part={part}>
          <button
            type="button"
            className="st-horizon-duo"
            onClick={toggle}
            aria-label={ar ? "افتح مشهد التلة" : "Open full hill scene"}
          >
            {us.them && (
              <Bean
                role={theirRole}
                face={theirFace}
                size={quiet ? 40 : 44}
                bust
                act={fresh ? { key: fresh.id, do: "hop" } : undefined}
              />
            )}
            <Bean
              role={myRole}
              face={myFace}
              size={48}
              bust
              act={reaction ? { key: reaction.key, do: reaction.kind === "flow" ? ["party", "dance"] : "hop" } : undefined}
            />
          </button>

          <div className="st-horizon-copy">
            {fresh ? (
              <Link href="/chat" className="st-horizon-msg">
                {fresh.kind === "photo" ? (ar ? "📷 صورة جديدة" : "📷 New photo") : fresh.kind === "voice" ? (ar ? "🎤 رسالة صوتية" : "🎤 Voice note") : fresh.body || (ar ? "رسالة جديدة" : "New message")}
              </Link>
            ) : (
              <b dir="auto">{headline}</b>
            )}
            <small className="u-num">
              {ar ? `${clampedPct}% اليوم` : `${clampedPct}% today`}
              {readiness ? ` · ⚡ ${readiness.score}` : ""}
              {isRamadan ? " · 🌙" : ""}
            </small>
          </div>

          <div className="st-horizon-actions">
            <button type="button" className="st-pill-btn" aria-label={ar ? "بحث" : "Search"} onClick={() => { vibrate("tap"); show({ k: "search" }); }}>
              <Icon name="search" className="size-4" />
            </button>
            {us.them && (
              <button type="button" className="st-pill-btn" aria-label={w("wear")} onClick={() => { vibrate("tap"); show({ k: "wear" }); }}>
                <Icon name="dress" className="size-4" />
              </button>
            )}
            <button type="button" className="st-pill-btn" aria-expanded={false} aria-label={ar ? "عرض الحديقة كاملة" : "Expand scene"} onClick={toggle}>
              <Icon name="down" className="size-4" />
            </button>
          </div>
        </header>
      )}
    </>
  );
}
