"use client";
import { useEffect, useRef, useState } from "react";
import { draft, setDraft } from "@/lib/drafts";
import { formatGameShareLine } from "@/lib/duo/arcade";
import { cakeOf, cakeScore, HALVES, LAYERS, slideAt, slides, stackOf } from "@/lib/duo/cake";
import { rpc } from "@/lib/duo/client";
import { jobName } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { post, refresh } from "@/lib/duo/store";
import type { Cake as Row, Role } from "@/lib/duo/types";
import type { Job } from "@/lib/jobs";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import { Bean, BeanShape, Duo, type Face } from "../Bean";
import { Count, Over } from "../parts";
import { Ending } from "../pea/ending";
import { useJobs } from "../useJobs";
import type { Us } from "../useUs";
import { CREAM, ICING } from "./art";

const TALL = 58, FOOT = 470, MID = 195;
const LIFT = 26;
const topOf = (i: number) => FOOT - TALL * (i + 1);

/** One layer, its foot in the middle at (0,0). */
function Layer({ i }: { i: number }) {
  const h = HALVES[i], n = Math.max(3, Math.round(h / 13)), w = (2 * h) / n;
  const drip = Array.from({ length: n }, (_, k) => `q${w / 2} ${k % 2 ? 24 : 15} ${w} 0`).join("");
  return (
    <g>
      <rect x={-h} y={-TALL} width={2 * h} height={TALL} rx={13} fill={CREAM[i]} />
      <path d={`M${-h} ${-TALL + 19}V${-TALL + 13}a13 13 0 0 1 13-13H${h - 13}a13 13 0 0 1 13 13v6H${-h}${drip}Z`} fill={ICING[i]} />
      {[...Array(n - 1)].map((_, k) => <circle key={k} cx={-h + w * (k + 1)} cy={-15} r={3.2} fill={ICING[i]} />)}
    </g>
  );
}

/** What stands so far. `lean` tips the whole thing a little, the way a crooked cake feels. */
function Tower({ offs, topper }: { offs: readonly number[]; topper?: [Role, Role] }) {
  const stack = stackOf(offs);
  const last = [...stack].reverse().find((l) => !l.fell);
  let up = 0;
  return (
    <>
      {stack.map((l, i) => {
        const at = topOf(up) + TALL;
        if (!l.fell) up++;
        const way = Math.sign(l.off) || 1;
        return (
          <g key={i} transform={l.fell ? `translate(${MID + way * 150} ${FOOT + 6}) rotate(${way * 24})` : `translate(${MID + l.x} ${at})`}>
            <g className={`u-live ${l.fell ? "ck-off" : "ck-in"}`} style={{ ["--way" as string]: way }}><Layer i={i} /></g>
          </g>
        );
      })}
      {topper && last && (
        <g className="u-live ck-top" >
          <g transform={`translate(${MID + last.x - 17} ${FOOT - TALL * up + 2}) scale(.33)`}><BeanShape role={topper[0]} face="happy" look={3} /></g>
          <g transform={`translate(${MID + last.x + 17} ${FOOT - TALL * up + 2}) scale(-.33 .33)`}><BeanShape role={topper[1]} face="happy" look={3} /></g>
        </g>
      )}
    </>
  );
}
const Plate = () => <><rect x={MID - 126} y={FOOT} width={252} height={13} rx={6.500} fill="#7d8aa8" /><rect x={MID - 34} y={FOOT + 11} width={68} height={16} fill="#66738f" /></>;

/** A cake each for one job. The straighter one wins, and the job is the loser's. */
export function CakeGame({ us, job, close }: { us: Us; job: string; close: () => void }) {
  const { s, w } = us;
  const list = useJobs();
  const j = list?.all.find((x) => x.id === job);
  const k = cakeOf(s.cakes, job);
  const { tryIt } = us;
  const asked = useRef(false);
  useEffect(() => {
    if (k || asked.current) return;
    asked.current = true;
    void tryIt(async () => { await rpc("cake_new", { p_job: job }); refresh(["cakes"], 0); }).then((ok) => { if (!ok) close(); });
  }, [k, job, tryIt, close]);
  const name = j ? jobName(j, us.lang) : "";
  return (
    <Over title={<span className="j-title">{k?.done_at ? w("cake") : name}</span>} tone={`ck-over ${k?.done_at ? `f-over ${k.loser === null ? "" : `f-${us.s.members.find((m) => m.seat !== k.loser)?.role}`}` : ""}`} onClose={close}>
      {!k ? null : k.done_at && k.mine && k.theirs ? <Verdict us={us} k={k} name={name} /> : <Bake key={k.id} us={us} k={k} j={j} />}
    </Over>
  );
}

const keptOf = (id: string): number[] => {
  try {
    const x = JSON.parse(draft(`cake-${id}`) || "[]") as unknown;
    return Array.isArray(x) && x.every((n) => Number.isInteger(n)) ? (x as number[]).slice(0, LAYERS) : [];
  } catch {
    return [];
  }
};
function Bake({ us, k, j }: { us: Us; k: Row; j?: Job }) {
  const { w, wt, theirRole, myRole, them, tryIt, dir } = us;
  // What was dropped stays dropped: leaving halfway and coming back goes on with the same cake.
  const [offs, setOffs] = useState<number[]>(() => k.mine ?? keptOf(k.id));
  const all = k.mine ?? offs;
  const at = all.length, done = at >= LAYERS;
  const mover = useRef<SVGGElement>(null), since = useRef(0);
  const slide = slides(k.seed)[Math.min(at, LAYERS - 1)];
  const stack = stackOf(all), top = [...stack].reverse().find((l) => !l.fell)?.x ?? 0, up = stack.filter((l) => !l.fell).length;
  const [hit, setHit] = useState<{ n: number; good: boolean } | null>(null);

  useEffect(() => {
    if (done) return;
    since.current = 0;
    let id = requestAnimationFrame(function tick(now) {
      since.current ||= now;
      mover.current?.setAttribute("transform", `translate(${MID + slideAt(slide, (now - since.current) / 1000)} ${FOOT - TALL * up - LIFT})`);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [slide, up, done]);

  const name = j && them ? jobName(j, them.lang) : "";
  const sending = useRef(false);
  useEffect(() => {
    if (k.mine || offs.length < LAYERS || sending.current) return;
    sending.current = true;
    void tryIt(async () => { await rpc("cake_put", { p_id: k.id, p_layers: offs, p_say: name }); refresh(["cakes", "jobs", "posts"], 0); }).then((ok) => {
      if (ok) setDraft(`cake-${k.id}`, "");
      else sending.current = false;
    });
  }, [offs, k, name, tryIt]);

  const drop = (stamp: number) => {
    if (done || !since.current) return;
    // The moment of the touch counts, not of the next frame; fall back to performance.now() if WebView event timeStamp uses epoch ms.
    const aligned = Number.isFinite(stamp) && Math.abs(stamp - since.current) < 600_000 ? stamp : performance.now();
    const x = slideAt(slide, Math.max(0, aligned - since.current) / 1000);
    const off = Math.round((x - top) * 10), next = [...offs, off];
    since.current = 0;
    setOffs(next);
    setDraft(`cake-${k.id}`, JSON.stringify(next));
    const good = Math.abs(off) < 60;
    setHit({ n: next.length, good });
    vibrate(good ? "done" : stackOf(next).at(-1)!.fell ? "warn" : "tap");
  };
  const lastOff = Math.abs(offs.at(-1) ?? 0);
  const mood: Face = done ? "happy" : !offs.length ? "look" : lastOff < 60 ? "laugh" : lastOff < 200 ? "happy" : lastOff < 450 ? "shock" : "cry";
  const theirs: Face = done ? "calm" : !offs.length ? "wink" : lastOff < 60 ? "grumpy" : lastOff < 200 ? "calm" : "laugh";
  const sides: [Role, Face][] = [[theirRole, theirs], [myRole, mood]];
  return (
    <div className="ck" data-done={done || undefined}>
      <button type="button" className="ck-stage" disabled={done} aria-label={w("cake.tap")} onPointerDown={(e) => drop(e.timeStamp)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); drop(e.timeStamp); } }}>
        <svg viewBox="0 86 390 470" aria-hidden>
          <path d="M-300 512Q195 470 690 512V1400H-300Z" fill="var(--ck-table)" />
          <Plate />
          <g key={offs.length} className={`u-live ${offs.length && !done ? "ck-wob" : ""}`} style={{ ["--by" as string]: Math.min(1, lastOff / 300) }}><Tower offs={all} topper={done ? (dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole]) : undefined} /></g>
          {!done && <g ref={mover} transform={`translate(-300 ${FOOT - TALL * up - LIFT})`}><Layer i={at} /></g>}
          {hit?.good && <g key={`h${hit.n}`} className="u-live ck-star" transform={`translate(${MID + top} ${FOOT - TALL * up + TALL / 2})`}>{[...Array(8)].map((_, i) => <path key={i} d="M0-92v-20" stroke="var(--u-sun)" strokeWidth={7} strokeLinecap="round" transform={`rotate(${i * 45})`} />)}</g>}
        </svg>
        <span className="ck-dots" aria-hidden>{[...Array(LAYERS)].map((_, i) => <i key={i} data-on={i < at || undefined} />)}</span>
      </button>
      <div className="ck-pair" aria-hidden>{sides.map(([r, f], i) => <Bean key={r} role={r} face={f} look={i ? -3 : 3} size={92} bust />)}</div>
      <p className="ck-say u-h2" key={done ? "d" : "p"}>{done ? (k.theirs_in ? "" : w("cake.in")) : offs.length ? "" : k.theirs_in ? wt("cake.theirs") : w("cake.rule")}</p>
      {!done && <p className="ck-tap" aria-hidden><b>{w("cake.tap")}</b></p>}
    </div>
  );
}

const FIELD = [-70, 90, 530, 350] as const, PLACE = { mid: 195, ground: 414, apart: 78, size: 1.18 };
function Verdict({ us, k, name }: { us: Us; k: Row; name: string }) {
  const { w, me, myRole, theirRole, dir, s, lang } = us;
  const mine = k.loser !== null && k.loser === me?.seat;
  const won = k.loser === null ? null : (s.members.find((m) => m.seat !== k.loser)?.role ?? null);
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  const [up, setUp] = useState(false);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => { setUp(true); vibrate("done"); }, 450);
    return () => clearTimeout(id);
  }, []);
  const face = (r: Role): Face => (won ? (r === won ? "laugh" : "grumpy") : "happy");
  const cakes = [[theirRole, k.theirs!], [myRole, k.mine!]] as const;
  const shareBakeoff = async () => {
    if (shared || sharing) return;
    setSharing(true);
    try {
      const body = formatGameShareLine({
        gameName: name ? `${w("cake")} (${name})` : w("cake"),
        lang,
        outcome: k.loser === null ? "draw" : mine ? "lost" : "won",
        mine: Math.round(cakeScore(k.mine!) / 250),
        theirs: Math.round(cakeScore(k.theirs!) / 250),
      });
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not share");
    } finally {
      setSharing(false);
    }
  };
  return (
    <div className="f-end ck-end">
      <h2 className="u-big u-pop u-live">{k.loser === null ? w("cake.level") : mine ? w("cake.lost") : w("cake.won")}</h2>
      <p className="u-h2 ck-job"><bdi>{name}</bdi></p>
      <div className="ck-two">
        {cakes.map(([r, offs]) => (
          <div key={r} data-role={r}>
            <svg viewBox="30 90 330 410" aria-hidden><Plate /><g className="u-live" data-lost={(won && r !== won) || undefined}><Tower offs={offs} /></g></svg>
            <b className="u-num u-live" data-up={(up && r === won) || undefined}><Count n={up ? Math.round(cakeScore(offs) / 250) : 0} /></b>
          </div>
        ))}
      </div>
      <div className="f-stage">
        <svg viewBox="0 0 390 120" preserveAspectRatio="none" aria-hidden><path d="M0 46Q150-14 390 40V120H0Z" fill="var(--u-grass)" /></svg>
        <Duo box={FIELD} at={PLACE} left={left} right={right} faces={[face(left), face(right)]} moments={false} as={Ending} tune={(d) => { const e = d as Ending; e.won = won; e.start(); }} />
      </div>
      <div className="f-foot" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.55rem" }}>
        {s.phase === "paired" && (
          <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} onClick={() => void shareBakeoff()}>
            {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (lang === "ar" ? "💬 شارك النتيجة" : "💬 Share bake-off")}
          </button>
        )}
        <button type="button" className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={() => show({ k: "jobs" })}>{w("jobs")}</button>
      </div>
    </div>
  );
}
