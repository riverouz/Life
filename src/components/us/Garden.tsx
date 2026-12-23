"use client";
import { memo, useEffect, useState } from "react";
import { BLOOM_EVENT, toldDays } from "@/lib/duo/bloom";
import { gardenOf, lookOf, spotFor, type Flower, type Look } from "@/lib/duo/garden";
import type { Us } from "./useUs";

/** A flower's head round (0,0), about 16 across. Flat, like everything else out here. */
function Head({ look }: { look: Look }) {
  const { kind, petals, heart } = look;
  if (kind === 0) return <>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={0} cy={-4.6} r={3.9} fill={petals} transform={`rotate(${a})`} />)}<circle r={3.1} fill={heart} /></>;
  if (kind === 1) return <><path d="M-7-6Q-7 7 0 7T7-6L3.500-2.500 0-7.500-3.500-2.500Z" fill={petals} /><path d="M-3-1Q-3 7 0 7T3-1L0-6Z" fill={heart} opacity={0.55} /></>;
  if (kind === 2) return <><circle r={7} fill={petals} /><circle r={3} fill={heart} /></>;
  return <>{[0, 45, 90, 135].map((a) => <rect key={a} x={-7.8} y={-2.1} width={15.6} height={4.2} rx={2.1} fill={petals} transform={`rotate(${a})`} />)}<circle r={3.4} fill={heart} /></>;
}

const Plant = memo(function Plant({ f, fresh, bud }: { f: Pick<Flower, "x" | "y" | "size" | "arch" | "look">; fresh?: boolean; bud?: boolean }) {
  return (
    <g transform={`translate(${f.x} ${f.y}) scale(${f.size})`}>
      <g className={fresh ? "g-grow u-live" : undefined}>
        {!f.arch && <><path d="M0 0Q1.500-8 0-15" stroke="var(--u-stem)" strokeWidth={2.4} fill="none" strokeLinecap="round" /><path d="M0-3.500Q7-4 7.500-9.500 1-9.500 0-3.500Z" fill="var(--u-stem)" /></>}
        <g transform={f.arch ? undefined : "translate(0 -17)"}>
          {bud ? <path d="M-4.500 3Q-5.500-6 0-8 5.500-6 4.500 3 0 6-4.500 3Z" fill={f.look.petals} /> : <Head look={f.look} />}
        </g>
      </g>
    </g>
  );
});

/** The day's own flower, for beside its date. */
export function DayFlower({ day, size = 30 }: { day: string; size?: number }) {
  return <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden style={{ flex: "none" }}><circle r={12} fill="var(--u-grass)" /><Head look={lookOf(day)} /></svg>;
}

/** Flowers in the scene's 390 by 452 grid, back row first. */
export const Blooms = memo(function Blooms({ days, wedding, fresh, bud, part }: { days: string; wedding: string | null; fresh?: string | null; bud?: string | null; part: "arch" | "grass" }) {
  const list = days ? days.split(",") : [];
  const all = gardenOf(list, wedding).filter((f) => f.arch === (part === "arch")).sort((a, b) => a.y - b.y);
  const spot = bud ? spotFor(bud, list, wedding) : null;
  return (
    <>
      {all.map((f) => <Plant key={f.day} f={f} fresh={f.day === fresh} />)}
      {spot && bud && spot.arch === (part === "arch") && <Plant f={{ ...spot, look: lookOf(bud) }} bud />}
    </>
  );
});

const SEEN = "life-duo-garden";
/** The flowers so far, today's if it opened since this phone last looked, and today's bud while it waits for the other one. */
export function useGarden(us: Us): { days: string; fresh: string | null; bud: string | null } {
  const { s, today } = us;
  const days = s.blooms.map((b) => b.day).sort().join();
  const newest = days.slice(-10);
  const [seen, setSeen] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const couple = s.couple?.id.slice(0, 8);
  useEffect(() => {
    const look = () => setMine(toldDays().includes(`${couple}:${today}`));
    const id = setTimeout(() => {
      setSeen(localStorage.getItem(SEEN) ?? "");
      look();
    }, 0);
    window.addEventListener(BLOOM_EVENT, look);
    return () => {
      clearTimeout(id);
      window.removeEventListener(BLOOM_EVENT, look);
    };
  }, [couple, today]);
  useEffect(() => {
    if (seen !== null && newest) localStorage.setItem(SEEN, newest);
  }, [seen, newest]);
  return { days, fresh: seen !== null && newest > seen ? newest : null, bud: mine && !days.includes(today) ? today : null };
}

/** The meadow and its arch on their own, wide and low, for the top of the album. */
export function Meadow({ us }: { us: Us }) {
  const { days, bud } = useGarden(us);
  return (
    <svg viewBox="0 214 390 206" aria-hidden className="g-meadow">
      <path d="M0 330Q100 262 210 306T390 284V452H0Z" fill="var(--u-grass-2)" />
      <ArchArt />
      <Blooms days={days} wedding={us.wedding} part="arch" bud={bud} />
      <path d="M0 380Q120 340 220 362T390 352V452H0Z" fill="var(--u-grass)" />
      <Blooms days={days} wedding={us.wedding} part="grass" bud={bud} />
    </svg>
  );
}

export function ArchArt() {
  return (
    <g transform="translate(195 322)">
      <path d="M-34 0V-44a34 34 0 0 1 68 0V0" fill="none" stroke="var(--u-cloud)" strokeWidth={9} />
      <circle cx={-32} cy={-58} r={8} fill="#ff8a6b" /><circle cx={-16} cy={-75} r={9} fill="#ffd1c2" /><circle cx={6} cy={-79} r={9} fill="#ff8a6b" /><circle cx={26} cy={-66} r={8} fill="#ffd1c2" />
    </g>
  );
}
