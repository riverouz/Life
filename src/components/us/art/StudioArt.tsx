"use client";
import { useId } from "react";

/**
 * Bespoke flat 2D Paper-Craft micro-illustration kit.
 * Matches Pea stroke weight, rounded caps/joins, and ink palette with zero gradients or 3D.
 */
const INK = "#1b2445";

export function WaterVessel({ ratio, drop = 0, size = 68 }: { ratio: number; drop?: number; size?: number }) {
  const uid = useId().replace(/:/g, "");
  const r = Math.max(0, Math.min(1, ratio));
  const y = 78 - r * 54;
  return (
    <svg viewBox="0 0 72 90" width={size} height={Math.round((size * 90) / 72)} className="st-water-vessel" aria-hidden>
      <defs>
        <clipPath id={`wv-${uid}`}>
          <path d="M18 18h36l-4 57a8 8 0 0 1-8 7H30a8 8 0 0 1-8-7Z" />
        </clipPath>
      </defs>
      <path d="M18 18h36l-4 57a8 8 0 0 1-8 7H30a8 8 0 0 1-8-7Z" fill="var(--st-paper-1)" />
      <g clipPath={`url(#wv-${uid})`}>
        <g className="st-liquid" style={{ transform: `translateY(${y}px)` }}>
          <path d="M0 0q18-6 36 0t36 0V90H0Z" fill="#4aa8f5" />
          <path d="M0 5q18-5 36 0t36 0V90H0Z" fill="#2d8ee6" opacity={0.45} />
          <circle cx={27} cy={18} r={3} fill="#bce3ff" opacity={0.85} />
          <circle cx={43} cy={30} r={2.4} fill="#bce3ff" opacity={0.75} />
          <circle cx={34} cy={44} r={2} fill="#bce3ff" opacity={0.7} />
        </g>
      </g>
      <path d="M18 18h36l-4 57a8 8 0 0 1-8 7H30a8 8 0 0 1-8-7Z" fill="none" stroke={INK} strokeWidth={3.6} strokeLinejoin="round" />
      <path d="M25 26l2.2 38" stroke="#ffffff" strokeWidth={3} strokeLinecap="round" opacity={0.7} />
      <path d="M14 18h44" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      {!!drop && (
        <path key={drop} d="M36 2q7 9 7 13a7 7 0 0 1-14 0q0-4 7-13Z" fill="#4aa8f5" stroke={INK} strokeWidth={2.2} />
      )}
    </svg>
  );
}

export function MealBowl({ count, ramadan = false, size = 48 }: { count: number; ramadan?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 64 56" width={size} height={Math.round((size * 56) / 64)} aria-hidden>
      <path d="M10 28h44l-4 14a14 14 0 0 1-13 10H27a14 14 0 0 1-13-10Z" fill="#e86f4c" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M14 28h36" stroke="#fff3ec" strokeWidth={3} strokeLinecap="round" />
      <path d="M20 52h24" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
      <path d="M40 24l12-16" stroke="#f0b254" strokeWidth={3.2} strokeLinecap="round" />
      <path d="M32 24l10-18" stroke="#c98932" strokeWidth={3.2} strokeLinecap="round" />
      {count > 0 && (
        <>
          <path d="M22 20q-3-5 0-9" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" opacity={0.65} />
          <path d="M30 19q-3-5 0-9" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" opacity={0.65} />
        </>
      )}
      {ramadan && (
        <path d="M14 8a7 7 0 1 0 8 9 5.5 5.5 0 1 1-8-9Z" fill="#ffc531" stroke={INK} strokeWidth={1.8} />
      )}
    </svg>
  );
}

export function SleepMoon({ asleep = false, size = 48 }: { asleep?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 64 56" width={size} height={Math.round((size * 56) / 64)} aria-hidden>
      <path d="M34 8a17 17 0 1 0 16 24 13.5 13.5 0 1 1-16-24Z" fill={asleep ? "#ffc531" : "#c7bfff"} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M12 43a8 8 0 0 1 7-11 10 10 0 0 1 19 0 7 7 0 0 1 5 11Z" fill="var(--st-paper-1)" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <circle cx={49} cy={14} r={2.5} fill="#ffc531" />
      <circle cx={56} cy={22} r={2} fill="#ffc531" />
      <circle cx={14} cy={18} r={2.2} fill="#a99ff5" />
    </svg>
  );
}

export function WeightDial({ pct = 0.5, size = 48 }: { pct?: number; size?: number }) {
  const clamped = Math.max(0, Math.min(1, pct));
  const deg = -58 + clamped * 116;
  return (
    <svg viewBox="0 0 64 56" width={size} height={Math.round((size * 56) / 64)} aria-hidden>
      <rect x={8} y={6} width={48} height={44} rx={12} fill="#dce2f5" stroke={INK} strokeWidth={3.2} />
      <path d="M16 26a16 16 0 0 1 32 0Z" fill="#ffffff" stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
      <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: "32px 25px", transition: "transform 0.5s var(--st-spring-snappy)" }}>
        <path d="M32 25V13" stroke="#d8402f" strokeWidth={3} strokeLinecap="round" />
      </g>
      <circle cx={32} cy={25} r={3} fill={INK} />
      <rect x={18} y={36} width={28} height={5} rx={2.5} fill="#8a96be" />
    </svg>
  );
}

export function GymPlates({ active = false, size = 48 }: { active?: boolean; size?: number }) {
  const main = active ? "#f0932b" : "#8a96be";
  return (
    <svg viewBox="0 0 64 52" width={size} height={Math.round((size * 52) / 64)} aria-hidden>
      <path d="M6 26h52" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
      <rect x={10} y={13} width={7} height={26} rx={3.5} fill={main} stroke={INK} strokeWidth={2.8} />
      <rect x={17} y={17} width={6} height={18} rx={3} fill="#ffc531" stroke={INK} strokeWidth={2.6} />
      <rect x={47} y={13} width={7} height={26} rx={3.5} fill={main} stroke={INK} strokeWidth={2.8} />
      <rect x={41} y={17} width={6} height={18} rx={3} fill="#ffc531" stroke={INK} strokeWidth={2.6} />
      {active && <path d="M32 6l2.5 5 5 1-3.8 3.6 1 5-4.7-2.6-4.7 2.6 1-5-3.8-3.6 5-1Z" fill="#ffc531" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />}
    </svg>
  );
}

export function RoomArt({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden>
      <path d="M10 27L28 11l18 16v18a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4Z" fill="#ffe6a3" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M6 28L28 9l22 19" fill="none" stroke="#e8694f" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23 49V35a5 5 0 0 1 10 0v14Z" fill="#3f7bf6" stroke={INK} strokeWidth={2.6} />
      <circle cx={28} cy={22} r={3.5} fill="#ff8a6b" />
    </svg>
  );
}

export function JarArt({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden>
      <rect x={14} y={14} width={28} height={35} rx={10} fill="#e8f4fe" stroke={INK} strokeWidth={3} />
      <rect x={17} y={8} width={22} height={8} rx={3.5} fill="#f0b254" stroke={INK} strokeWidth={2.8} />
      <path d="M22 29c0-3 4-5 6-2 2-3 6-1 6 2 0 4-6 8-6 8s-6-4-6-8Z" fill="#ff6b6b" stroke={INK} strokeWidth={1.8} />
      <circle cx={22} cy={41} r={3} fill="#ffc531" />
      <circle cx={34} cy={38} r={2.5} fill="#8fd0a0" />
      <circle cx={31} cy={21} r={2.2} fill="#ffc531" />
    </svg>
  );
}

export function WheelArt({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden>
      <circle cx={28} cy={28} r={20} fill="#ffffff" stroke={INK} strokeWidth={3} />
      <path d="M28 8a20 20 0 0 1 20 20H28Z" fill="#ffc531" />
      <path d="M48 28a20 20 0 0 1-20 20V28Z" fill="#3f7bf6" />
      <path d="M28 48A20 20 0 0 1 8 28h20Z" fill="#ff8a6b" />
      <path d="M8 28A20 20 0 0 1 28 8v20Z" fill="#8fd0a0" />
      <circle cx={28} cy={28} r={20} fill="none" stroke={INK} strokeWidth={3} />
      <circle cx={28} cy={28} r={5} fill="#ffffff" stroke={INK} strokeWidth={2.6} />
    </svg>
  );
}

export function DatesArt({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden>
      <rect x={8} y={12} width={40} height={36} rx={9} fill="#ffffff" stroke={INK} strokeWidth={3} />
      <path d="M8 22h40V21a9 9 0 0 0-9-9H17a9 9 0 0 0-9 9Z" fill="#e8694f" stroke={INK} strokeWidth={2.8} />
      <path d="M19 8v8M37 8v8" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
      <path d="M22 33c0-2.5 3.5-4.5 6-1.5 2.5-3 6-1 6 1.5 0 3.5-6 7.5-6 7.5s-6-4-6-7.5Z" fill="#ff6b6b" />
    </svg>
  );
}

export function CouchArt({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 56 48" width={size} height={Math.round((size * 48) / 56)} aria-hidden>
      <rect x={6} y={10} width={44} height={28} rx={7} fill="#ffd97d" stroke={INK} strokeWidth={3} />
      <path d="M24 18l12 6-12 6Z" fill="#d8402f" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M6 20a4 4 0 0 0 0 8M50 20a4 4 0 0 1 0 8" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

export function PulseArt({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 56 48" width={size} height={Math.round((size * 48) / 56)} aria-hidden>
      <path d="M10 19c0-7 9-11 18-3 9-8 18-4 18 3 0 11-18 22-18 22S10 30 10 19Z" fill="#ff7d73" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M15 22h7l3-6 5 11 3-5h8" fill="none" stroke="#ffffff" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FlowBadgeArt({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 2l2.6 5.6L21 8.5l-4.5 4.2 1.2 6.3L12 16l-5.7 3 1.2-6.3L3 8.5l6.4-.9Z" fill="#ffc531" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
    </svg>
  );
}
