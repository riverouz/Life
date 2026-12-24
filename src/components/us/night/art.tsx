import { useId } from "react";
import type { Role } from "@/lib/duo/types";
import { BeanShape, type Face } from "../Bean";

/** A small house with one window. Lit while its owner is up; dark once they're in bed. */
export function House({ x, y, size = 1, role, face, lit }: { x: number; y: number; size?: number; role: Role; face: Face; lit: boolean }) {
  const id = useId();
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-62-86L0-132 62-86" fill={role === "bride" ? "#f0a500" : "#2456c9"} stroke={role === "bride" ? "#f0a500" : "#2456c9"} strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" />
      <rect x={-54} y={-92} width={108} height={92} rx={8} fill="#f4ead8" />
      <clipPath id={id}><rect x={-36} y={-78} width={72} height={62} rx={10} /></clipPath>
      <rect className="nt-lit" x={-36} y={-78} width={72} height={62} rx={10} fill={lit ? "#ffe27a" : "#26315f"} />
      <g clipPath={`url(#${id})`}><g transform="translate(0 6) scale(.55)" className="nt-in" opacity={lit ? 1 : 0.82}><BeanShape role={role} face={face} legs={false} /></g></g>
      <rect x={-40} y={-20} width={80} height={8} rx={4} fill="#cdb79c" />
    </g>
  );
}
export const Moon = ({ x, y, r }: { x: number; y: number; r: number }) => <path d={`M${x + r * 0.3} ${y - r}a${r} ${r} 0 1 0 ${r * 0.7} ${r * 1.35}a${r * 0.86} ${r * 0.86} 0 0 1 ${-r * 0.7} ${-r * 1.35}Z`} fill="#fff1c2" />;
/** Stars over a picture that stays on the page: two sheets that dim in turn, which the phone does without drawing anything again. */
export const StarSheets = ({ at, view }: { at: readonly (readonly [number, number])[]; view: string }) => <>{[0, 1].map((k) => <svg key={k} viewBox={view} className="u-live nt-star nt-sheet" style={{ animationDelay: `${k * -1.5}s` }} aria-hidden>{at.map(([x, y], i) => (i % 2 === k ? <circle key={x} cx={x} cy={y} r={i % 3 ? 2 : 3} fill="#fff1c2" /> : null))}</svg>)}</>;
export const Stars = ({ at }: { at: readonly (readonly [number, number])[] }) => <>{at.map(([x, y], i) => <circle key={x} className="u-live nt-star" style={{ animationDelay: `${(i * 0.7) % 3}s` }} cx={x} cy={y} r={i % 3 ? 2 : 3} fill="#fff1c2" />)}</>;
export function Letter({ role, size }: { role: Role; size: number }) {
  const [a, b] = role === "bride" ? ["#ffc531", "#ffd563"] : ["#3f7bf6", "#5c90ff"];
  return (
    <svg viewBox="0 0 64 46" width={size} aria-hidden>
      <rect width={64} height={46} rx={9} fill={a} /><path d="M3 5Q5 0 11 0H53Q59 0 61 5L38 27Q32 32 26 27Z" fill={b} />
      <circle cx={32} cy={27} r={8.500} fill="#ff5d4d" /><path d="M32 31.500c-4-2.800-5-4.400-5-6.100a2.500 2.500 0 0 1 5-.8 2.500 2.500 0 0 1 5 .8c0 1.700-1 3.300-5 6.100Z" fill="#fff" />
    </svg>
  );
}
