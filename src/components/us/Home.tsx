"use client";
import Link from "next/link";
import { daysBetween } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import { questionFor, questionText } from "@/lib/duo/questions";
import { amount, duelScore, goalSum, revealState, slotAt } from "@/lib/duo/rules";
import type { Post } from "@/lib/duo/types";
import { usePush } from "@/lib/duo/usePush";
import { Icon } from "../Icon";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { Bean, DishArt, Duo, isFace } from "./Bean";
import { Both } from "./Both";
import { GameArt } from "./games/art";
import { goalText } from "./goals";
import { myMoves, unread } from "./news";
import { Count, Photo, Roll } from "./parts";
import { sendPoke } from "./pea/moments";
import { useHour, useUs, type Us } from "./useUs";

export function Home() {
  const us = useUs();
  const { s, w, wt, today, theirRole, myRole, lang } = us;
  const hour = useHour();
  const push = usePush();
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
          <button className="u-btn u-btn-soft" style={{ marginBottom: 16 }} onClick={() => void push.ask()}><Icon name="bell" className="size-6" />{w("me.push")}</button>
        )}
        <div className="u-tiles">
          <button className="u-tile u-tile-tall u-sun" onClick={() => show({ k: "plate", day: today, slot })}>
            <h2 className="u-h2">{w(`slot.${slot}`)}</h2>
            <small>{st === "open" ? w("plate.open") : st === "mine" ? w("plate.wait") : st === "theirs" ? wt("plate.theirs") : w("plate.hide")}</small>
            <PlateArt us={us} state={st} plate={plate} />
          </button>
          {q && (
            <button className="u-tile u-coral" onClick={() => show({ k: "question", day: today })}>
              <h2 className="u-h2" style={{ fontSize: "calc(1.0625rem * var(--zt))", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{questionText(q, lang)}</h2>
              <span className="u-tile-end">
                <small>{qs === "open" ? w("q.open") : qs === "mine" ? w("q.waiting") : qs === "theirs" ? wt("q.theirs") : w("q.short")}</small>
                <Bean role={qs === "theirs" ? theirRole : myRole} face={qs === "open" ? "laugh" : qs === "mine" ? "wink" : qs === "theirs" ? "happy" : "look"} look={-2} size={56} bust />
              </span>
            </button>
          )}
          <Link href={open ? `/play?g=${open.kind}` : "/play"} data-mine={!!turn} className="u-tile u-blue" style={{ justifyContent: "space-between" }}>
            <GameArt kind={open?.kind ?? "four"} size={42} />
            <h2 className="u-h2" style={{ fontSize: "calc(1.125rem * var(--zt))" }}>{open ? (turn ? w("play.yours") : wt("play.theirs")) : w("tab.play")}</h2>
          </Link>
        </div>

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
    <div className="u-art">
      <DishArt role={whose} sitter={state === "empty" ? myRole : whose} state={state === "empty" ? "peek" : "sat"} touch={false} tall={252} />
    </div>
  );
}

/** Where the two stand in the picture: a band across the lower part, feet on the grass. */
const FIELD = { cx: 0, cy: 118, w: 390, h: 292 };
/** The two of them outside: pulling the rope while a duel is on, standing together when it isn't. */
export function Scene({ us, pull, hour }: { us: Us; pull: number | null; hour: number | null }) {
  const { s, w, theirRole, myRole, today, wedding, dir } = us;
  const left = wedding ? daysBetween(today, wedding) : null;
  const count = left === null ? null : Math.abs(left);
  const label = left === null ? "" : left === 0 ? w("days.today") : left < 0 ? w("days.married") : left === 1 ? w("days.one") : left <= 10 ? w("days.few") : w("days.many");
  // Day or night comes from the theme, here and in every game, so the sky never changes between two screens.
  const late = hour !== null && (hour >= 22 || hour < 5) && document.documentElement.dataset.theme === "dark";
  const last = [...s.posts].reverse().find((p) => p.author !== s.me && !p.gone_at && ["text", "photo", "sticker"].includes(p.kind));
  const fresh = unread(us) > 0 ? last : undefined;

  // The partner stands where Arabic or English reading starts, me on the other side.
  const rtl = dir === "rtl";
  const X = (x: number) => (rtl ? 390 - x : x);
  const lastAt = s.posts.length ? Date.parse(s.posts[s.posts.length - 1].created_at) : 0;
  const quiet = hour !== null && lastAt > 0 && Math.abs(hour - new Date(lastAt).getHours()) > 7 && s.posts[s.posts.length - 1].created_at.slice(0, 10) !== new Date().toISOString().slice(0, 10);
  const nap = late && !s.here.on && !fresh;

  return (
    <header className="u-scene">
      {/* Taller on top than the drawing needs, so the number clears a phone's status bar. */}
      <div className="u-land" aria-hidden>
        {/* What drifts is its own layer, so the phone only slides it and never redraws the hills. */}
        <Piece x={X(322)} y={118} w={96} h={96} className="u-orb"><circle r={46} fill="var(--u-orb)" opacity={0.35} /><circle r={32} fill="var(--u-orb)" /></Piece>
        {[0, 1].map((k) => (
          <svg key={k} viewBox="0 0 390 230" className={`u-stars u-stars-${k}`}>{[[40, 90], [96, 60], [70, 190], [352, 200], [290, 60], [250, 190]].filter((_, i) => i % 2 === k).map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.5} fill="var(--u-orb)" />)}</svg>
        ))}
        <Piece x={X(66)} y={122} w={110} h={64} className="u-cloud"><path d="M-46 24h70a14 14 0 0 0 0-28 22 22 0 0 0-42-6 17 17 0 0 0-28 34Z" fill="var(--u-cloud)" /></Piece>
        <Piece x={X(250)} y={200} w={90} h={50} className="u-cloud u-cloud-2"><path d="M-30 14h48a10 10 0 0 0 0-20 16 16 0 0 0-30-4 12 12 0 0 0-18 24Z" fill="var(--u-cloud)" opacity={0.75} /></Piece>
        <svg viewBox="0 0 390 452">
        <path d="M0 330Q100 262 210 306T390 284V452H0Z" fill="var(--u-grass-2)" />
        <g transform="translate(195 322)">
          <path d="M-34 0V-44a34 34 0 0 1 68 0V0" fill="none" stroke="var(--u-cloud)" strokeWidth={9} />
          <circle cx={-32} cy={-58} r={8} fill="#ff8a6b" /><circle cx={-16} cy={-75} r={9} fill="#ffd1c2" /><circle cx={6} cy={-79} r={9} fill="#ff8a6b" /><circle cx={26} cy={-66} r={8} fill="#ffd1c2" />
        </g>
        <path d="M0 380Q120 340 220 362T390 352V452H0Z" fill="var(--u-grass)" />
        </svg>
      </div>
      <Duo
        className="u-field2" box={FIELD} left={rtl ? myRole : theirRole} right={rtl ? theirRole : myRole}
        pull={pull === null ? null : rtl ? -pull : pull} quiet={quiet} close={left !== null && left >= 0 && left <= 14}
        asleep={rtl ? [false, nap] : [nap, false]}
        onTouch={(role, kind) => { if (role === theirRole) sendPoke(kind); }}
      />
      <div className="u-count">{count !== null && (<>{left !== 0 && <Roll className="u-big u-num" n={count} />}<span>{label}</span></>)}</div>
      {fresh && (
        <Link href="/chat" className="u-say u-pop" key={fresh.id} style={{ insetInlineStart: "7%", bottom: "51%", ["--tail" as string]: rtl ? "calc(100% - 48px)" : "30px" }}><Preview post={fresh} us={us} /></Link>
      )}
    </header>
  );
}

/** One thing in the sky, centred on a point of the 390 by 452 picture. */
function Piece({ x, y, w, h, className, children }: { x: number; y: number; w: number; h: number; className: string; children: React.ReactNode }) {
  return <svg viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} className={`u-piece ${className}`} style={{ left: `${((x - w / 2) / 390) * 100}%`, top: `${((y - h / 2) / 452) * 100}%`, width: `${(w / 390) * 100}%` }}>{children}</svg>;
}

function Preview({ post, us }: { post: Post; us: Us }) {
  if (post.kind === "photo") return <Photo path={post.photo} alt={us.w("chat.photo")} />;
  const face = post.meta.face;
  if (post.kind === "sticker" && isFace(face)) return <Bean role={us.theirRole} face={face} size={56} bust />;
  return <span>{post.body}</span>;
}
