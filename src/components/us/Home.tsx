"use client";
import Link from "next/link";
import { useRef, type MouseEvent, type ReactNode } from "react";
import { daysBetween, localDay } from "@/lib/dates";
import { countForm } from "@/lib/duo/copy";
import { show } from "@/lib/duo/overlay";
import { homeOrder, partOf24 } from "@/lib/duo/now";
import { flowerAt, gardenOf } from "@/lib/duo/garden";
import { questionFor } from "@/lib/duo/questions";
import { amount, duelScore, goalSum, mealNow, revealState } from "@/lib/duo/rules";
import type { Post } from "@/lib/duo/types";
import { clockOf, readMeta } from "@/lib/duo/voice";
import { growFrom } from "@/lib/grow";
import { occasionOf } from "@/lib/hijri";
import { useAskOnce, usePush } from "@/lib/duo/usePush";
import { numberShows, unitFor } from "@/lib/i18n";
import { useDayCheckin, useSettings } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { AlbumTile } from "./Album";
import { Bean, Duo, isFace, type Face } from "./Bean";
import { Both } from "./Both";
import { DuelCard, useOffer } from "./DuelCard";
import { GoalCard, useFill } from "./GoalCard";
import { ArchArt, Blooms, gridPoint, unpack, useGarden } from "./Garden";
import { goalText } from "./goals";
import { HabitCall } from "./habits/Two";
import { StoryDoor } from "./story/Story";
import { HomeDay } from "./health/HomeDay";
import { NextJob } from "./Jobs";
import { unread } from "./news";
import { GameArt } from "./games/art";
import { StampCall } from "./Stamp";
import { GameTile, PlateLead, PlateTile, QuestionLead, QuestionTile, SleepLead } from "./Now";
import { NightLead, NightTile } from "./night/Card";
import { Count, Photo, useBelow } from "./parts";
import { Meet } from "./pea/meet";
import { sendPoke } from "./pea/moments";
import { HereButtons, useMeetShow, WaitsBubble } from "./Meet";
import { HillHouse, MarkCard, MissionCard, Shelf, TripCard, VoteCall } from "./onward/HomeCards";
import { HangerArt } from "./onward/art";
import { DayCard } from "./onward/DayCard";
import { ThenCard } from "./onward/ThenCard";
import { daysToTrip, tripState } from "./onward/Things";
import { useHour, useNight, useUs, type Us } from "./useUs";
import { Furniture, Guests, Lights, Poles, useBuilt } from "./Wedding";

export function Home() {
  const us = useUs();
  const { s, w, today, theirRole, myRole } = us;
  const hour = useHour();
  const push = usePush();
  useAskOnce(push);
  const below = useBelow();
  const duel = s.duels.find((d) => !d.closed_at);
  const on = duel?.accepted_at ? duel : undefined;
  const score = on && duelScore(on, s.duelDays, s.me, today);
  const meal = mealNow(today, hour ?? 12), slot = meal.slot;
  const plate = s.reveals.find((r) => r.kind === "meal" && r.day === meal.day && r.slot === slot);
  const ask = s.reveals.find((r) => r.kind === "question" && r.day === today);
  const q = s.couple ? questionFor(s.couple.id, today) : null;
  // What comes first follows the hour, and what's already done makes room for the next thing.
  const checkin = useDayCheckin(today);
  const keepsSleep = useSettings()?.showSleep;
  const night = useNight(us);
  const h = hour ?? 12;
  const [lead, ...rest] = homeOrder({
    night: !night || !us.them || !(night.late || night.mine) ? null : !night.mine && (h >= 23 || h < 11 || night.theirs || night.waits) ? "lead" : "tile",
    part: partOf24(hour ?? 12),
    slept: keepsSleep && checkin ? checkin.sleep != null : null,
    plate: revealState(plate, s.me),
    question: q ? revealState(ask, s.me) : null,
  });
  const goals = s.goals.filter((g) => !g.done_at).slice(0, 3);
  const fill = useFill(goals, us);
  // What Life offers further up isn't offered again at the foot.
  const offer = useOffer(us), free = !duel && !offer;

  return (
    <div className="u">
      <Scene us={us} pull={score?.pull ?? null} hour={hour} />
      <div className="u-sheet">
        <div className="up-priority">
          <AppUpdateCard />
          <DayCard us={us} />
          <StampCall us={us} />
          <MarkCard us={us} />
          <VoteCall us={us} />
        </div>
        <HomeDay us={us} />
        <StoryDoor us={us} />
        <HabitCall us={us} />
        {on && score ? (
          <button className="u-tugrow" onClick={() => show({ k: "duel" })}>
            <Count className="u-big u-num" n={score.theirs} show={(n) => amount(on.metric, n)} />
            <span className="u-quiet" style={{ fontWeight: 600 }}>{w(`m.${on.metric}`)}</span>
            <Count className="u-big u-num" n={score.mine} show={(n) => amount(on.metric, n)} />
          </button>
        ) : <DuelCard us={us} />}

        {lead === "night" && night ? <NightLead us={us} n={night} /> : lead === "sleep" ? <SleepLead us={us} /> : lead === "question" && q ? <QuestionLead us={us} q={q} r={ask} /> : <PlateLead us={us} day={meal.day} slot={slot} r={plate} />}
        {below && <>
        <Deck label={w("mission")}>
          {rest.map((c) => c === "plate" ? <PlateTile key={c} us={us} day={meal.day} slot={slot} r={plate} /> : c === "question" && q ? <QuestionTile key={c} us={us} q={q} r={ask} /> : c === "game" ? <GameTile key={c} us={us} /> : c === "night" && night ? <NightTile key={c} us={us} n={night} /> : null)}
          <MissionCard us={us} />
          <AlbumTile us={us} />
        </Deck>

        <Both us={us} />

        <DayCard us={us} far />
        <NextJob us={us} />
        <TripCard us={us} />
        <Shelf us={us} />
        <ThenCard us={us} />
        {push.can && !push.on && (
          <button className="u-btn u-btn-soft" style={{ marginTop: 20 }} onClick={() => void push.ask().then((r) => r !== "settings" && toast("", w(r === "on" ? "me.pushOn" : "me.pushNo")))}><Icon name="bell" className="size-6" />{w("me.push")}</button>
        )}

        {goals.length > 0 && (
        <section className="u-section">
          <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
            <h2 className="u-h2 u-grow">{w("goals")}</h2>
            <button className="u-btn u-btn-soft u-btn-sm" onClick={() => show({ k: "goal" })}>{w("goal.new")}</button>
          </div>
          <div className="u-stack">
            {goals.map((g) => <GoalCard key={g.id} us={us} g={g} fill={fill(g)} />)}
          </div>
        </section>
        )}
        <div className="up-world" aria-label={us.lang === "ar" ? "عالمنا" : "Our world"}>
          <button className="up-world-tile u-sun" onClick={() => { vibrate("tap"); show({ k: "room" }); }}>
            <i aria-hidden>🏠</i>
            <b>{us.lang === "ar" ? "بيتنا" : "Our Home"}</b>
            <small>{us.lang === "ar" ? "زيّنوا غرفتكم سوا" : "Decorate together"}</small>
          </button>
          <button className="up-world-tile u-coral" onClick={() => { vibrate("tap"); show({ k: "jar" }); }}>
            <i aria-hidden>🫙</i>
            <b>{us.lang === "ar" ? "جرة الحب" : "Love Jar"}</b>
            <small>{us.lang === "ar" ? "رسايل دافية مخبّاة" : "Hidden sweet notes"}</small>
          </button>
          <button className="up-world-tile u-skybg" onClick={() => { vibrate("tap"); show({ k: "spinner" }); }}>
            <i aria-hidden>🎡</i>
            <b>{us.lang === "ar" ? "العجلة" : "Spin for It"}</b>
            <small>{us.lang === "ar" ? "نحسمها بلفة" : "Pick together"}</small>
          </button>
          <button className="up-world-tile u-mist" onClick={() => { vibrate("tap"); show({ k: "dates" }); }}>
            <i aria-hidden>📅</i>
            <b>{us.lang === "ar" ? "مناسباتنا" : "Our Dates"}</b>
            <small>{us.lang === "ar" ? "أيامنا الحلوة" : "Milestones & trips"}</small>
          </button>
        </div>

        {(goals.length === 0 || free) && (
          <div className="lk-starts">
            {goals.length === 0 && <button className="u-tile u-blue" onClick={() => show({ k: "goal" })}><svg viewBox="0 0 72 48" aria-hidden><path d="M2 46Q34 10 70 46Z" fill="var(--u-grass)" /><path d="M38 28V5" stroke="var(--u-ink)" strokeWidth={3.5} strokeLinecap="round" /><path d="M38 5h21l-6 6 6 6H38Z" fill="#ff8a6b" /></svg><b>{w("goal.new")}</b></button>}
            {free && <button className="u-tile u-sun" onClick={() => show({ k: "duel" })}><GameArt kind="tug" size={56} /><b>{w("duel.new")}</b></button>}
          </div>
        )}
        </>}
      </div>
    </div>
  );
}

/** What takes both of them today, side by side to push through with a thumb. The next one always shows its edge. */
function Deck({ label, children }: { label: string; children: ReactNode }) {
  return <section className="lk-deal"><h2 className="u-h2">{label}</h2><div className="lk-deck no-scrollbar">{children}</div></section>;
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
