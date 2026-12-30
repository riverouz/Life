"use client";
import { memo, useEffect, useRef, useState } from "react";
import { BULBS, CAKE, CHAIRS, GIFTS, GUESTS, isNew, POLE, standing, WIRE } from "@/lib/duo/build";
import { Crowd } from "./pea/crowd";
import { onMoment } from "./pea/moments";
import { mount, wake } from "./pea/stage";

const SEEN = "life-duo-built";
/** How many days were left when this phone last looked at the hill, so what came since can turn up in front of them. */
export function useBuilt(left: number | null): number | null | undefined {
  const [seen, setSeen] = useState<number | null>();
  useEffect(() => {
    if (left === null) return;
    const id = setTimeout(() => {
      let was: string | null = null;
      try { was = localStorage.getItem(SEEN); } catch {}
      const num = was === null ? NaN : Number(was);
      // A wedding moved to a later date starts again from what stands there now.
      setSeen(!Number.isFinite(num) ? null : Math.max(num, left));
      try { localStorage.setItem(SEEN, String(left)); } catch {}
    }, 0);
    return () => clearTimeout(id);
  }, [left]);
  return seen;
}
type Props = { left: number | null; seen: number | null | undefined };
/** Turns up with a small bounce, one after another. */
const turnUp = (at: number, { left, seen }: Props, n: number) =>
  seen !== undefined && isNew(at, seen, left) ? { className: "h-new u-live", style: { animationDelay: `${0.35 + n * 0.07}s` } } : {};

/** Chairs, the cake and the gifts on the skyline. Drawn before the meadow, so flowers stand in front of them. */
export const Furniture = memo(function Furniture(p: Props) {
  const up = standing(p.left);
  const tiers = CAKE.at.filter(up).length, gifts = GIFTS.at.filter(up).length;
  return (
    <g>
      {[...CHAIRS].sort((a, b) => Number(b.back) - Number(a.back)).map((c, i) => up(c.at) && (
        <g key={c.at} transform={`translate(${c.x} ${c.y}) scale(${c.right ? -1 : 1} 1)`}>
          <g {...turnUp(c.at, p, i)}>
            <path d="M-8-10L-9.500 3M9-10L10.500 3" stroke="var(--h-leg)" strokeWidth={3} strokeLinecap="round" />
            <path d="M-10-10L-13-33" stroke="var(--h-chair)" strokeWidth={5.500} strokeLinecap="round" />
            <path d="M-10-10H10" stroke="var(--h-chair)" strokeWidth={6} strokeLinecap="round" />
            <circle cx={-12} cy={-25} r={3.200} fill="#ff8a6b" />
          </g>
        </g>
      ))}
      {gifts > 0 && (
        <g transform={`translate(${GIFTS.x} ${GIFTS.y}) scale(1.3)`}>
          <g {...turnUp(GIFTS.at[0], p, 2)}><rect x={-12} y={-13} width={15} height={13} rx={2.5} fill="#7a6cf0" /><path d="M-4.500-13V0" stroke="#fff" strokeWidth={2.6} /></g>
          {gifts > 1 && <g {...turnUp(GIFTS.at[1], p, 4)}><rect x={3.5} y={-10} width={10} height={10} rx={2} fill="#ff8a6b" /><path d="M8.500-10V0" stroke="#fff" strokeWidth={2.2} /></g>}
          {gifts > 2 && <g {...turnUp(GIFTS.at[2], p, 6)}><rect x={-10} y={-23} width={10} height={10} rx={2} fill="#2fa596" /><path d="M-5-23v10" stroke="#fff" strokeWidth={2.2} /><path d="M-5-23q-6-6-6-1ZM-5-23q6-6 6-1Z" fill="#fff" /></g>}
        </g>
      )}
      {tiers > 0 && (
        <g transform={`translate(${CAKE.x} ${CAKE.y}) scale(1.25)`}>
          <g {...turnUp(CAKE.at[0], p, 1)}><path d="M0-12V0M-6 0H6" stroke="var(--h-leg)" strokeWidth={3} strokeLinecap="round" /><path d="M-15-15H15L12-7Q8-10 5-7T-2-7-9-7L-12-7Z" fill="var(--h-cloth)" /></g>
          {tiers > 1 && <g {...turnUp(CAKE.at[1], p, 3)}><rect x={-11} y={-25} width={22} height={10} rx={2.5} fill="#ffd1c2" /><path d="M-11-22q3.700 4 7.300 0t7.400 0 7.300 0" stroke="#fff" strokeWidth={2.2} fill="none" /></g>}
          {tiers > 2 && <g {...turnUp(CAKE.at[2], p, 5)}><rect x={-8} y={-34} width={16} height={9} rx={2.5} fill="#fff" /><circle cx={-4} cy={-29.500} r={1.500} fill="#ff8a6b" /><circle cx={0.500} cy={-29.500} r={1.500} fill="#ff8a6b" /><circle cx={5} cy={-29.500} r={1.500} fill="#ff8a6b" /></g>}
          {tiers > 3 && <g {...turnUp(CAKE.at[3], p, 7)}><rect x={-5} y={-42} width={10} height={8} rx={2} fill="#ffd1c2" /></g>}
          {tiers > 4 && <g {...turnUp(CAKE.at[4], p, 9)}><ellipse cx={-2.700} cy={-45.500} rx={2.600} ry={3.800} fill="#ffc531" /><ellipse cx={2.900} cy={-45.500} rx={2.600} ry={3.800} fill="#3f7bf6" /></g>}
        </g>
      )}
    </g>
  );
});

/** Planted behind the hill. */
export const Poles = memo(function Poles({ left }: { left: number | null }) {
  if (!standing(left)(BULBS[0].at)) return null;
  return [POLE.x, 390 - POLE.x].map((x) => <g key={x}><path d={`M${x} ${POLE.top}V${POLE.foot}`} stroke="var(--h-chair)" strokeWidth={5} strokeLinecap="round" /><circle cx={x} cy={POLE.top - 3} r={5} fill="#ff8a6b" /></g>);
});

const HUES = ["#ffc531", "#ff8a6b", "#ffffff"];
/** A wire from each pole to the arch, and the bulbs. At night they glow. */
export const Lights = memo(function Lights(p: Props) {
  const up = standing(p.left);
  const bulbs = BULBS.filter((b) => up(b.at));
  if (!bulbs.length) return null;
  return (
    <g>
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? "translate(390 0) scale(-1 1)" : undefined}>
          <path d={WIRE} fill="none" stroke="var(--h-wire)" strokeWidth={2} />
        </g>
      ))}
      {bulbs.map((b, i) => (
        <g key={b.at} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
          <g {...turnUp(b.at, p, i)}>
            <circle className="h-halo" cy={8} r={13} fill="#ffd76a" />
            <path d="M0 0V3" stroke="var(--h-wire)" strokeWidth={3.4} strokeLinecap="round" />
            <path className="h-bulb" d="M0 2.500C5.500 5 6.200 8.500 6.200 10.200a6.200 6.200 0 0 1-12.400 0C-6.200 8.500-5.500 5 0 2.500Z" fill={HUES[b.hue]} />
          </g>
        </g>
      ))}
    </g>
  );
});

const BOX = [0, 214, 390, 146] as const;
/** The guests on their chairs, alive like the two of them and stopped by the same switch. */
export function Guests({ left, seen, top, tall }: Props & { top: number; tall: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const crowd = useRef<Crowd | null>(null);
  const any = GUESTS.some((g) => standing(left)(g.at));
  useEffect(() => {
    const el = canvas.current;
    if (!any || !el || seen === undefined) return;
    const c = (crowd.current ??= new Crowd(BOX));
    c.set(GUESTS.filter((g) => standing(left)(g.at)), (at) => isNew(at, seen, left), left === 0);
    // Painted once by hand, so they are there on a phone where nobody moves.
    const g = el.getContext("2d"), px = Math.min(3, window.devicePixelRatio || 1);
    if (g && el.clientWidth && document.documentElement.hasAttribute("data-peas-still")) {
      el.width = Math.round(el.clientWidth * px); el.height = Math.round(el.clientHeight * px);
      c.step(3);
      g.setTransform(el.width / BOX[2], 0, 0, el.height / BOX[3], 0, (-BOX[1] * el.height) / BOX[3]);
      c.draw(g);
    }
    const off = mount(el, c);
    const un = onMoment((m) => { if (["open", "goal", "party", "win", "lose", "poke", "here"].includes(m)) { c.cheer(m === "poke" || m === "here" ? 0.7 : 1.8); wake(); } });
    return () => { off(); un(); };
  }, [any, left, seen]);
  if (!any) return null;
  return <div className="h-guests" style={{ top: `${(100 * (BOX[1] - top)) / tall}%`, height: `${(100 * BOX[3]) / tall}%` }}><canvas ref={canvas} aria-hidden /></div>;
}
