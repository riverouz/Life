"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { addDays, daysBetween, localDay } from "@/lib/dates";
import { pickCoachTip } from "@/lib/coach";
import { countForm } from "@/lib/duo/copy";
import { show } from "@/lib/duo/overlay";
import { homeOrder, partOf24 } from "@/lib/duo/now";
import { flowerAt, gardenOf } from "@/lib/duo/garden";
import { questionFor } from "@/lib/duo/questions";
import { duelScore, mealNow, revealState } from "@/lib/duo/rules";
import type { Post } from "@/lib/duo/types";
import { clockOf, readMeta } from "@/lib/duo/voice";
import { growFrom } from "@/lib/grow";
import { occasionOf } from "@/lib/hijri";
import { parseHomeLens, type HomeLens } from "@/lib/homeLayout";
import { useAskOnce, usePush } from "@/lib/duo/usePush";
import { numberShows } from "@/lib/i18n";
import { useDayCheckin, useImported, usePrefs, useSettings, useSets, useWater } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { withViewTransition } from "@/lib/viewTransition";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import { CoachBanner } from "./CoachBanner";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { Bean, Duo, isFace, type Face } from "./Bean";
import { useOffer } from "./DuelCard";
import { useFill } from "./GoalCard";
import { ArchArt, Blooms, gridPoint, unpack, useGarden } from "./Garden";
import { myMoves, unread } from "./news";
import { StampCall } from "./Stamp";
import { Count, Photo } from "./parts";
import { Meet } from "./pea/meet";
import { sendPoke } from "./pea/moments";
import { HereButtons, useMeetShow, WaitsBubble } from "./Meet";
import { statsOf, useMyDay, useSeries } from "./health/data";
import { HillHouse, MarkCard, VoteCall } from "./onward/HomeCards";
import { HangerArt } from "./onward/art";
import { DayCard } from "./onward/DayCard";
import { daysToTrip, tripState } from "./onward/Things";
import { CompactHero } from "./hub/CompactHero";
import { InputHub } from "./hub/InputHub";
import { TogetherShowcase } from "./hub/TogetherShowcase";
import { useHour, useNight, useUs, type Us } from "./useUs";
import { Furniture, Guests, Lights, Poles, useBuilt } from "./Wedding";

export function Home() {
  const us = useUs();
  const { s, today } = us;
  const hour = useHour();
  const push = usePush();
  useAskOnce(push);
  const [expanded, setExpanded] = useState(false);
  const [lens, setLens] = useState<HomeLens>("today");
  useEffect(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get("studio") === "expand") setExpanded(true);
      setLens(parseHomeLens(qs.get("lens")));
    } catch {}
  }, []);

  const duel = s.duels.find((d) => !d.closed_at);
  const on = duel?.accepted_at ? duel : undefined;
  const score = on && duelScore(on, s.duelDays, s.me, today);
  const meal = mealNow(today, hour ?? 12), slot = meal.slot;
  const plate = s.reveals.find((r) => r.kind === "meal" && r.day === meal.day && r.slot === slot);
  const ask = s.reveals.find((r) => r.kind === "question" && r.day === today);
  const q = s.couple ? questionFor(s.couple.id, today) : null;
  const checkin = useDayCheckin(today);
  const settings = useSettings();
  const prefs = usePrefs();
  const watchToday = useImported(today);
  const waterToday = useWater(today);
  const sets = useSets();
  const series = useSeries(today);
  const keepsSleep = settings?.showSleep;
  const night = useNight(us);
  const h = hour ?? 12;
  const [lead, ...rest] = homeOrder({
    night: !night || !us.them || !(night.late || night.mine) ? null : !night.mine && (h >= 23 || h < 11 || night.theirs || night.waits) ? "lead" : "tile",
    part: partOf24(h),
    slept: keepsSleep && checkin ? checkin.sleep != null : null,
    plate: revealState(plate, s.me),
    question: q ? revealState(ask, s.me) : null,
  });
  const goals = s.goals.filter((g) => !g.done_at).slice(0, 3);
  const fill = useFill(goals, us);
  const offer = useOffer(us), free = !duel && !offer;
  const waitingTogether = unread(us) + myMoves(us).length;

  const myDay = useMyDay(today);
  const longestOpenStreak = myDay
    ? Math.max(0, ...myDay.due.filter((x) => !myDay.isDone(x)).map((x) => statsOf(x, myDay.days(x), today, myDay.settings).current))
    : 0;
  const rhrVals = series ? [...series.heart.entries()].filter(([d]) => d < today && d >= addDays(today, -14)).map(([, v]) => v) : [];
  const rhrBase = rhrVals.length >= 3 ? rhrVals.reduce((a, b) => a + b, 0) / rhrVals.length : null;
  const rawCoachTip = pickCoachTip({
    month: Number(today.slice(5, 7)),
    hour: h,
    ramadan: prefs.ramadan || occasionOf(today) === "ramadan",
    workedOutToday: !!sets?.some((x) => x.day === today),
    stepsToday: watchToday?.steps ?? 0,
    recentSleep: series ? [today, addDays(today, -1), addDays(today, -2)].map((d) => series.sleep.get(d) ?? null) : [],
    sleepGoal: prefs.goals.sleep ?? 7.5,
    waterCount: waterToday?.count ?? 0,
    waterGoal: settings?.waterGoal ?? 8,
    rhrToday: series?.heart.get(today) ?? watchToday?.resting ?? null,
    rhrBase,
    longestOpenStreak,
  });

  const switchLens = (next: HomeLens) => {
    if (next === lens) return;
    vibrate("tick");
    withViewTransition(() => setLens(next));
  };

  return (
    <div className="u">
      <CompactHero
        us={us}
        hour={hour}
        expanded={expanded}
        onToggleExpand={() => setExpanded((v) => !v)}
        fullScene={<Scene us={us} pull={score?.pull ?? null} hour={hour} />}
      />
      <div className="st-sheet">
        <div className="st-home-lens" role="tablist" aria-label={us.lang === "ar" ? "عرض الرئيسية" : "Home view"}>
          <button type="button" role="tab" aria-selected={lens === "today"} onClick={() => switchLens("today")}>
            <span>{us.lang === "ar" ? "اليوم والتسجيل" : "Today's Log"}</span>
            {myDay && myDay.due.length > 0 && <small className="st-lens-pill u-num">{myDay.did}/{myDay.due.length}</small>}
          </button>
          <button type="button" role="tab" aria-selected={lens === "together"} onClick={() => switchLens("together")}>
            <span>{us.lang === "ar" ? "سوا وعالمنا" : "Together & World"}</span>
            {waitingTogether > 0 && <span className="st-badge u-num">{waitingTogether > 9 ? "9+" : waitingTogether}</span>}
          </button>
        </div>

        <div className="up-priority">
          <AppUpdateCard />
          <DayCard us={us} />
          <StampCall us={us} />
          <MarkCard us={us} />
          <VoteCall us={us} />
          <CoachBanner us={us} tip={rawCoachTip} compact />
        </div>

        {lens === "today" ? (
          <InputHub
            us={us}
            hour={hour}
            onOpenTogether={us.s.phase === "paired" ? () => switchLens("together") : undefined}
            waitingTogether={waitingTogether}
          />
        ) : (
          <TogetherShowcase
            us={us}
            lead={lead}
            rest={rest}
            night={night}
            q={q}
            ask={ask}
            meal={meal}
            plate={plate}
            on={on}
            score={score}
            goals={goals}
            fill={fill}
            free={free}
            push={push}
          />
        )}
      </div>
    </div>
  );
}

/** Where the two stand in the picture, and the part of it they move in. */
const FIELD = [0, 144, 390, 292] as const;
/** The sky above the count is left out, so what's useful now starts higher. */
const TOP = 110, TALL = 452 - TOP, VIEW = `0 ${TOP} 390 ${TALL}`;
/** Where the sun or the moon stands in each part of the day. */
const ORB = { morning: [338, 272, 34], noon: [340, 196, 30], evening: [330, 290, 40], night: [336, 194, 27] } as const;
const SPOTS = { mid: 195, ground: 408, apart: 63, rope: { at: 107, slide: 22, flag: 62, lean: 11, reach: 36 } };
/** The two of them outside: pulling the rope while a duel is on, standing together when it isn't. */
export function Scene({ us, pull, hour }: { us: Us; pull: number | null; hour: number | null }) {
  const { s, w, theirRole, myRole, today, wedding, dir } = us;
  const left = wedding ? daysBetween(today, wedding) : null;
  // Once they are married the next thing to count down to is the trip.
  const trip = tripState(us), away = left !== null && left < 0 && trip.left !== null && trip.left > 0 ? trip.left : null;
  const count = away ?? (left === null ? null : Math.abs(left));
  const label = away !== null ? daysToTrip(us, away) : left === null ? "" : left === 0 ? w("days.today") : w(`${left < 0 ? "wed" : "days"}.${us.lang === "en" ? (count === 1 ? "one" : "many") : countForm(count ?? 0)}`);
  const part = partOf24(hour ?? 12);
  const late = hour !== null && (hour >= 22 || hour < 5);
  const last = [...s.posts].reverse().find((p) => p.author !== s.me && !p.gone_at && !p.meta.night && ["text", "photo", "sticker", "voice"].includes(p.kind));
  const waiting = unread(us);
  const fresh = waiting > 0 ? last : undefined;

  // The partner stands where Arabic or English reading starts, me on the other side.
  const rtl = dir === "rtl";
  const X = (x: number) => (rtl ? 390 - x : x);
  const night = useNight(us);
  const tune = useMeetShow(us);
  const theirFace: Face = night?.theirs && !s.here.on ? "sleep" : pull === null ? (fresh ? "happy" : s.here.on || !late ? "calm" : "sleep") : pull < -0.08 ? "laugh" : pull > 0.08 ? "grit" : "calm";
  const myFace: Face = night?.mine ? "sleep" : pull === null ? "happy" : pull > 0.08 ? "laugh" : pull < -0.08 ? "grit" : "calm";
  const lastAt = s.posts.at(-1)?.created_at;
  const garden = useGarden(us);
  const seen = useBuilt(left);
  const quiet = hour !== null && !!lastAt && localDay(lastAt) !== us.today;

  // A tap on a flower opens its day. One of the two in front of it gets the tap first.
  const poked = useRef(0);
  const pick = (e: MouseEvent<HTMLElement>) => {
    const svg = e.currentTarget.querySelector("svg");
    if (!svg || (e.target as Element).closest("a") || e.timeStamp - poked.current < 600) return;
    const f = flowerAt(gardenOf(unpack(garden.days), wedding), ...gridPoint(svg, e.clientX, e.clientY));
    if (!f) return;
    growFrom(e.clientX, e.clientY);
    show({ k: "day", day: f.day });
  };

  return (
    <header className="u-scene" data-part={part} onClick={pick}>
      <div className="n-field">
        <svg viewBox={VIEW} aria-hidden>
          <circle cx={X(ORB[part][0])} cy={ORB[part][1]} r={ORB[part][2]} fill="var(--u-orb)" />
          <Poles left={left} />
          <path d="M0 330Q100 262 210 306T390 284V452H0Z" fill="var(--u-grass-2)" />
          <HillHouse left={left} />
          <ArchArt />
          <Furniture left={left} seen={seen} />
        </svg>
        <Guests left={left} seen={seen} top={TOP} tall={TALL} />
        <svg viewBox={VIEW} aria-hidden className="h-front">
          <Blooms part="arch" wedding={wedding} {...garden} />
          <path d="M0 380Q120 340 220 362T390 352V452H0Z" fill="var(--u-grass)" />
          <Blooms part="grass" wedding={wedding} {...garden} />
        </svg>
        {/* What moves in the sky is its own layer, so the phone slides it and never redraws the hills. */}
        {[0, 1].map((k) => <svg key={k} viewBox={VIEW} aria-hidden className="u-sky-layer u-stars">{[[26, 128], [104, 206], [46, 218], [362, 150], [300, 236], [196, 196]].filter((_, i) => i % 2 === k).map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.5} fill="var(--u-orb)" />)}</svg>)}
        {!fresh && <svg viewBox={VIEW} aria-hidden className="u-sky-layer u-cloud"><path d={`M${X(62) - 40} 240h62a12 12 0 0 0 0-24 19 19 0 0 0-37-5 15 15 0 0 0-25 29Z`} fill="var(--u-cloud)" /></svg>}
        <svg viewBox={VIEW} aria-hidden className="h-front">
          <Lights left={left} seen={seen} />
          {occasionOf(today) === "ramadan" && (
            <g opacity={0.92}>
              <line x1={X(54)} y1={110} x2={X(54)} y2={156} stroke="var(--u-ink)" strokeWidth={1.5} />
              <path d={`M${X(47)} 156h14l3 11-10 10-10-10Z`} fill="#ffc531" stroke="var(--u-ink)" strokeWidth={1.6} strokeLinejoin="round" />
              <circle cx={X(54)} cy={166} r={3.5} fill="#fff3c4" />
              <path d={`M${X(ORB[part][0]) - 11} ${ORB[part][1] - 13}a15 15 0 1 0 18 22 12 12 0 1 1-18-22Z`} fill="var(--u-bg)" opacity={part === "night" ? 0.9 : 0} />
            </g>
          )}
          {left !== null && left >= 0 && left <= 7 && (
            <g>
              <path d="M18 148Q195 190 372 148" fill="none" stroke="var(--u-ink)" strokeWidth={1.6} opacity={0.55} />
              {[48, 92, 136, 180, 224, 268, 312, 344].map((x, i) => (
                <path key={x} d={`M${x - 9} ${156 + Math.sin(((x - 18) / 354) * Math.PI) * 14}l9 18 9-18Z`} fill={["#ffc531", "#ff8a6b", "#3f7bf6", "#fff"][i % 4]} opacity={0.9} />
              ))}
            </g>
          )}
        </svg>
        <Duo
          className="u-pair" style={{ top: `${(100 * (FIELD[1] - TOP)) / TALL}%`, height: `${(100 * FIELD[3]) / TALL}%` }} box={FIELD} at={SPOTS}
          left={rtl ? myRole : theirRole} right={rtl ? theirRole : myRole} faces={rtl ? [myFace, theirFace] : [theirFace, myFace]}
          as={Meet} tune={tune}
          pull={pull === null ? null : rtl ? -pull : pull} quiet={quiet} close={left !== null && left >= 0 && left <= 14}
          onTouch={(role, kind) => { poked.current = performance.now(); if (role === theirRole) sendPoke(kind); }}
        />
        <HereButtons us={us} />
        {us.them && <button className="o-hang" aria-label={w("wear")} onClick={(e) => { e.stopPropagation(); vibrate("tap"); show({ k: "wear" }); }}><HangerArt size={30} /></button>}
        <div className="u-count">{count !== null && (<>{count !== 0 && numberShows(count, us.lang) && <Count className="u-big u-num" n={count} show={(n) => String(Math.round(n))} />}<span data-solo={!!count && !numberShows(count, us.lang) || undefined}>{label}</span></>)}</div>
        {fresh && (
          <Link href="/chat" className="u-say u-pop" key={fresh.id} style={{ insetInlineStart: "7%", bottom: "63.5%", ["--tail" as string]: rtl ? "calc(100% - 48px)" : "30px" }}><Preview post={fresh} us={us} />{waiting > 1 && <b className="u-more u-num">{waiting > 9 ? "9+" : waiting}</b>}</Link>
        )}
        {!fresh && <WaitsBubble us={us} />}
      </div>
    </header>
  );
}

function Preview({ post, us }: { post: Post; us: Us }) {
  if (post.kind === "photo") return <Photo path={post.photo} alt={us.w("chat.photo")} />;
  const face = post.meta.face;
  if (post.kind === "voice") return <b className="v-said"><Icon name="mic" className="size-6" /><span className="u-num" dir="ltr">{clockOf(readMeta(post.meta).secs)}</span></b>;
  if (post.kind === "sticker" && isFace(face)) return <Bean role={us.theirRole} face={face} size={56} bust />;
  return <span>{post.body}</span>;
}
