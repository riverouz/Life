"use client";
import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import { daysBetween } from "@/lib/dates";
import { countForm } from "@/lib/duo/copy";
import { show } from "@/lib/duo/overlay";
import { flowerAt, gardenOf } from "@/lib/duo/garden";
import { questionFor, questionText } from "@/lib/duo/questions";
import { amount, duelScore, goalSum, revealState, slotAt } from "@/lib/duo/rules";
import type { Post } from "@/lib/duo/types";
import { clockOf, readMeta } from "@/lib/duo/voice";
import { useAskOnce, usePush } from "@/lib/duo/usePush";
import { toast } from "@/lib/toast";
import { Icon } from "../Icon";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { AlbumTile } from "./Album";
import { Bean, Cloche, Duo, isFace, type Face } from "./Bean";
import { Both } from "./Both";
import { GameArt } from "./games/art";
import { ArchArt, Blooms, gridPoint, unpack, useGarden } from "./Garden";
import { goalText } from "./goals";
import { NextJob } from "./Jobs";
import { myMoves, unread } from "./news";
import { Count, Photo } from "./parts";
import { sendPoke } from "./pea/moments";
import { useHour, useUs, type Us } from "./useUs";

export function Home() {
  const us = useUs();
  const { s, w, wt, today, theirRole, myRole, lang } = us;
  const hour = useHour();
  const push = usePush();
  useAskOnce(push);
  const duel = s.duels.find((d) => !d.closed_at);
  const on = duel?.accepted_at ? duel : undefined;
  const score = on && duelScore(on, s.duelDays, s.me, today);
  const slot = slotAt(hour ?? 12);
  const plate = s.reveals.find((r) => r.kind === "meal" && r.day === today && r.slot === slot);
  const st = revealState(plate, s.me);
  const ask = s.reveals.find((r) => r.kind === "question" && r.day === today);
  const qs = revealState(ask, s.me);
  const q = s.couple ? questionFor(s.couple.id, today) : null;
  const turn = myMoves(us)[0];
  const open = turn ?? s.games.find((g) => !g.over_at);
  const goals = s.goals.filter((g) => !g.done_at).slice(0, 3);

  return (
    <div className="u">
      <Scene us={us} pull={score?.pull ?? null} hour={hour} />
      <div className="u-sheet">
        <AppUpdateCard />
        {on && score ? (
          <button className="u-tugrow" onClick={() => show({ k: "duel" })}>
            <Count className="u-big u-num" n={score.theirs} show={(n) => amount(on.metric, n)} />
            <span className="u-quiet" style={{ fontWeight: 600 }}>{w(`m.${on.metric}`)}</span>
            <Count className="u-big u-num" n={score.mine} show={(n) => amount(on.metric, n)} />
          </button>
        ) : duel && duel.asked_by !== s.me ? (
          <button className="u-btn u-btn-sun" style={{ marginBottom: 16 }} onClick={() => show({ k: "duel" })}>{wt("duel.asks")}</button>
        ) : null}

        {push.can && !push.on && (
          <button className="u-btn u-btn-soft" style={{ marginBottom: 16 }} onClick={() => void push.ask().then((r) => r !== "settings" && toast("", w(r === "on" ? "me.pushOn" : "me.pushNo")))}><Icon name="bell" className="size-6" />{w("me.push")}</button>
        )}
        <div className="u-tiles">
          <button className="u-tile u-tile-tall u-sun" onClick={() => show({ k: "plate", day: today, slot })}>
            <h2 className="u-h2">{w(`slot.${slot}`)}</h2>
            <small>{st === "open" ? w("plate.open") : st === "mine" ? w("plate.wait") : st === "theirs" ? wt("plate.theirs") : w("plate.hide")}</small>
            <PlateArt us={us} state={st} plate={plate} />
          </button>
          {q && (
            <button className="u-tile u-coral" onClick={() => show({ k: "question", day: today })}>
              <h2 className="u-h2" style={{ fontSize: "calc(1.0625rem * var(--zt))", lineHeight: lang === "ar" ? 1.42 : undefined, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{questionText(q, lang)}</h2>
              <small>{qs === "open" ? w("q.open") : qs === "mine" ? w("q.waiting") : qs === "theirs" ? wt("q.theirs") : w("q.short")}</small>
            </button>
          )}
          <Link href={open ? `/play?g=${open.kind}` : "/play"} data-mine={!!turn} className="u-tile u-blue" style={{ justifyContent: "space-between" }}>
            <GameArt kind={open?.kind ?? "four"} size={42} />
            <h2 className="u-h2" style={{ fontSize: "calc(1.125rem * var(--zt))" }}>{open ? (turn ? w("play.yours") : wt("play.theirs")) : w("tab.play")}</h2>
          </Link>
          <AlbumTile us={us} />
        </div>

        <NextJob us={us} />

        <Both us={us} />

        <section className="u-section">
          <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
            <h2 className="u-h2 u-grow">{w("goals")}</h2>
            <button className="u-btn u-btn-soft u-btn-sm" onClick={() => show({ k: "goal" })}>{w("goal.new")}</button>
          </div>
          <div className="u-stack">
            {goals.map((g) => {
              const sum = goalSum(g, s.adds, s.me);
              return (
                <button key={g.id} onClick={() => show({ k: "goal" })} style={{ display: "block", width: "100%" }}>
                  <span style={{ display: "flex", gap: 12, fontWeight: 700, marginBottom: 6 }}>
                    <span className="u-grow">{goalText(us, g.title)}</span>
                    <span className="u-num"><bdi dir="ltr">{(sum.mine + sum.theirs).toLocaleString("en-US")} / {g.target.toLocaleString("en-US")}</bdi> {goalText(us, g.unit)}</span>
                  </span>
                  <span className="u-bar" aria-hidden>
                    <i style={{ width: `${(100 * Math.max(0, sum.theirs)) / g.target}%`, background: `var(--u-${theirRole === "bride" ? "sun" : "blue-body"})` }} />
                    <i style={{ width: `${(100 * Math.max(0, sum.mine)) / g.target}%`, background: `var(--u-${myRole === "bride" ? "sun" : "blue-body"})` }} />
                  </span>
                </button>
              );
            })}
          </div>
          {!duel && <button className="u-btn u-btn-soft" style={{ marginTop: 20 }} onClick={() => show({ k: "duel" })}>{w("duel.new")}</button>}
        </section>
      </div>
    </div>
  );
}

function PlateArt({ us, state, plate }: { us: Us; state: string; plate?: { id: string } }) {
  const { s, theirRole, myRole } = us;
  if (state === "open" && plate) {
    const two = s.parts.filter((p) => p.reveal_id === plate.id);
    const [a, b] = [two.find((p) => p.user_id !== s.me), two.find((p) => p.user_id === s.me)];
    return (
      <div className="u-art" style={{ padding: 10 }}>
        <div className="u-pairpic"><Photo path={a?.photo} /><Photo path={b?.photo} /></div>
      </div>
    );
  }
  const whose = state === "mine" ? myRole : theirRole;
  return (
    <div className="u-art" style={{ paddingBottom: 14 }}>
      <div style={{ position: "relative" }}>
        {state !== "empty" && <Bean role={whose} face={state === "theirs" ? "calm" : "happy"} look={3} size={74} bust className="u-over-lid" />}
        <Cloche role={whose} size={state === "empty" ? 140 : 158} up={state === "empty"} />
      </div>
    </div>
  );
}

/** Where the two stand in the picture, and the part of it they move in. */
const FIELD = [0, 144, 390, 292] as const;
const SPOTS = { mid: 195, ground: 408, apart: 63, rope: { at: 107, slide: 22, flag: 62, lean: 11, reach: 36 } };
/** The two of them outside: pulling the rope while a duel is on, standing together when it isn't. */
export function Scene({ us, pull, hour }: { us: Us; pull: number | null; hour: number | null }) {
  const { s, w, theirRole, myRole, today, wedding, dir } = us;
  const left = wedding ? daysBetween(today, wedding) : null;
  const count = left === null ? null : Math.abs(left);
  const label = left === null ? "" : left === 0 ? w("days.today") : w(`${left < 0 ? "wed" : "days"}.${us.lang === "en" ? (count === 1 ? "one" : "many") : countForm(count ?? 0)}`);
  // Day or night comes from the theme, here and in every game, so the sky never changes between two screens.
  const late = hour !== null && (hour >= 22 || hour < 5) && document.documentElement.dataset.theme === "dark";
  const last = [...s.posts].reverse().find((p) => p.author !== s.me && !p.gone_at && ["text", "photo", "sticker", "voice"].includes(p.kind));
  const waiting = unread(us);
  const fresh = waiting > 0 ? last : undefined;

  // The partner stands where Arabic or English reading starts, me on the other side.
  const rtl = dir === "rtl";
  const X = (x: number) => (rtl ? 390 - x : x);
  const theirFace: Face = pull === null ? (fresh ? "happy" : s.here.on || !late ? "calm" : "sleep") : pull < -0.08 ? "laugh" : pull > 0.08 ? "grit" : "calm";
  const myFace: Face = pull === null ? "happy" : pull > 0.08 ? "laugh" : pull < -0.08 ? "grit" : "calm";
  const lastAt = s.posts.at(-1)?.created_at, today0 = new Date().toISOString().slice(0, 10);
  const garden = useGarden(us);
  const quiet = hour !== null && !!lastAt && lastAt.slice(0, 10) !== today0;

  // A tap on a flower opens its day. One of the two in front of it gets the tap first.
  const poked = useRef(0);
  const pick = (e: MouseEvent<HTMLElement>) => {
    const svg = e.currentTarget.querySelector("svg");
    if (!svg || (e.target as Element).closest("a") || e.timeStamp - poked.current < 600) return;
    const f = flowerAt(gardenOf(unpack(garden.days), wedding), ...gridPoint(svg, e.clientX, e.clientY));
    if (f) show({ k: "day", day: f.day });
  };

  return (
    <header className="u-scene" onClick={pick}>
      {/* Taller on top than the drawing needs, so the number clears a phone's status bar. */}
      <svg viewBox="0 0 390 452" aria-hidden>
        <circle cx={X(322)} cy={118} r={32} fill="var(--u-orb)" />
        <path d="M0 330Q100 262 210 306T390 284V452H0Z" fill="var(--u-grass-2)" />
        <ArchArt />
        <Blooms part="arch" wedding={wedding} {...garden} />
        <path d="M0 380Q120 340 220 362T390 352V452H0Z" fill="var(--u-grass)" />
        <Blooms part="grass" wedding={wedding} {...garden} />
      </svg>
      {/* What moves in the sky is its own layer, so the phone slides it and never redraws the hills. */}
      {[0, 1].map((k) => <svg key={k} viewBox="0 0 390 452" aria-hidden className="u-sky-layer u-stars">{[[40, 90], [96, 60], [70, 190], [352, 200], [290, 60], [250, 190]].filter((_, i) => i % 2 === k).map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.5} fill="var(--u-orb)" />)}</svg>)}
      <svg viewBox="0 0 390 452" aria-hidden className="u-sky-layer u-cloud"><path d={`M${X(66) - 46} 146h70a14 14 0 0 0 0-28 22 22 0 0 0-42-6 17 17 0 0 0-28 34Z`} fill="var(--u-cloud)" /></svg>
      <Duo
        className="u-pair" style={{ top: `${(100 * FIELD[1]) / 452}%`, height: `${(100 * FIELD[3]) / 452}%` }} box={FIELD} at={SPOTS}
        left={rtl ? myRole : theirRole} right={rtl ? theirRole : myRole} faces={rtl ? [myFace, theirFace] : [theirFace, myFace]}
        pull={pull === null ? null : rtl ? -pull : pull} quiet={quiet} close={left !== null && left >= 0 && left <= 14}
        onTouch={(role, kind) => { poked.current = performance.now(); if (role === theirRole) sendPoke(kind); }}
      />
      <div className="u-count">{count !== null && (<>{left !== 0 && <Count className="u-big u-num" n={count} show={(n) => String(Math.round(n))} />}<span>{label}</span></>)}</div>
      {fresh && (
        <Link href="/chat" className="u-say u-pop" key={fresh.id} style={{ insetInlineStart: "7%", bottom: "51%", ["--tail" as string]: rtl ? "calc(100% - 48px)" : "30px" }}><Preview post={fresh} us={us} />{waiting > 1 && <b className="u-more u-num">{waiting > 9 ? "9+" : waiting}</b>}</Link>
      )}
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
