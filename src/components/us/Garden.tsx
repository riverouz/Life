"use client";
import { memo, useEffect, useState } from "react";
import { BLOOM_EVENT, toldDays } from "@/lib/duo/bloom";
import { headOf } from "@/lib/duo/flower";
import { flowerAt, gardenOf, isSpecial, lookOf, spotFor, type Bloom, type Flower, type Look } from "@/lib/duo/garden";
import { vibrate } from "@/lib/haptics";
import type { Us } from "./useUs";

const Head = ({ look }: { look: Look }) => <g dangerouslySetInnerHTML={{ __html: headOf(look) }} />;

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
export function DayFlower({ day, kind, size = 30, bare }: { day: string; kind?: string; size?: number; bare?: boolean }) {
  const look = lookOf(day, kind);
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden style={{ flex: "none", overflow: bare ? "visible" : undefined }}>
      {!bare && <circle r={12} fill="var(--u-grass)" />}
      <g transform={look.kind === "kebab" && !bare ? "scale(.82)" : undefined}><Head look={look} /></g>
    </svg>
  );
}
/** A flower on its stem, big enough to be the day itself. A day without one is a sprout. */
export function GrownFlower({ day, kind, there, size }: { day: string; kind?: string; there: boolean; size: number }) {
  const look = lookOf(day, kind);
  return (
    <svg viewBox="-14 -33 28 34" width={(size * 28) / 34} height={size} aria-hidden style={{ overflow: "visible" }}>
      {there ? <Plant f={{ x: 0, y: 0, size: 1.15, arch: false, look }} /> : <path d="M0 0V-7M0-6Q-7-6-7.500-12-1-12 0-6ZM0-5Q6-6 7-10 1-11 0-5Z" stroke="var(--u-stem)" strokeWidth={1.4} fill="var(--u-stem)" strokeLinejoin="round" />}
    </svg>
  );
}
/** The flowers as one word, so a drawing only runs again when one of them changes. */
const pack = (list: readonly Bloom[]) => [...list].sort((a, b) => a.day.localeCompare(b.day)).map((b) => (isSpecial(b.kind) ? `${b.day}:${b.kind}` : b.day)).join();
export const unpack = (days: string): Bloom[] => (days ? days.split(",").map((x) => ({ day: x.slice(0, 10), kind: x.slice(11) || undefined })) : []);

/** Flowers in the scene's 390 by 452 grid, back row first. */
export const Blooms = memo(function Blooms({ days, wedding, fresh, bud, part }: { days: string; wedding: string | null; fresh?: string | null; bud?: string | null; part: "arch" | "grass" }) {
  const list = unpack(days);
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
  const days = pack(s.blooms);
  const newest = days.slice(days.lastIndexOf(",") + 1).slice(0, 10);
  const [seen, setSeen] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const couple = s.couple?.id.slice(0, 8);
  useEffect(() => {
    const look = () => setMine(toldDays().includes(`${couple}:${today}`));
    const id = setTimeout(() => {
      let last = "";
      try { last = localStorage.getItem(SEEN) ?? ""; } catch {}
      setSeen(last);
      look();
    }, 0);
    window.addEventListener(BLOOM_EVENT, look);
    return () => {
      clearTimeout(id);
      window.removeEventListener(BLOOM_EVENT, look);
    };
  }, [couple, today]);
  useEffect(() => {
    if (seen !== null && newest) {
      try { localStorage.setItem(SEEN, newest); } catch {}
    }
  }, [seen, newest]);
  return { days, fresh: seen !== null && newest > seen ? newest : null, bud: mine && !s.blooms.some((b) => b.day === today) ? today : null };
}

/** Where a tap landed in the scene's grid, whatever part of it the drawing shows. */
export function gridPoint(svg: SVGSVGElement, clientX: number, clientY: number): [number, number] {
  const box = svg.getBoundingClientRect(), v = svg.viewBox.baseVal;
  if (!box.width || !box.height) return [v.x, v.y];
  return [v.x + ((clientX - box.left) / box.width) * v.width, v.y + ((clientY - box.top) / box.height) * v.height];
}

/** The meadow and its arch on their own, wide and low, for the top of the album. A flower opens its day. */
export function Meadow({ us, onDay }: { us: Us; onDay: (day: string) => void }) {
  const { days, bud } = useGarden(us);
  return (
    <svg
      viewBox="0 214 390 206" aria-hidden className="g-meadow"
      onClick={(e) => { const f = flowerAt(gardenOf(unpack(days), us.wedding), ...gridPoint(e.currentTarget, e.clientX, e.clientY)); if (f) { vibrate("tap"); onDay(f.day); } }}
    >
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
