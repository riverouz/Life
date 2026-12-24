import type { ReactNode } from "react";

/** The machines, drawn: ink for what stands, blue for what moves, yellow for what weighs. Known by the emoji they were saved with. */
const INK = { stroke: "currentColor", strokeWidth: 3.5, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const MOVES = "var(--u-blue-body)", WEIGHS = "var(--u-sun)";
const PICTURES: Record<string, ReactNode> = {
  "🏃": <><rect x="5" y="34" width="36" height="8" rx="4" fill={MOVES} /><path d="M36 34 40 11M40 11h-9M37.5 25H30" {...INK} /></>,
  "🚴": <><circle cx="14" cy="32" r="9" fill={WEIGHS} /><circle cx="14" cy="32" r="2.5" fill="currentColor" /><path d="M14 32 27 32 35 42M9 42h31M27 32V16M22 15h10M18 30 14 11M14 11H9" {...INK} /><rect x="21" y="12" width="13" height="5" rx="2.5" fill={MOVES} /></>,
  "⛷": <><circle cx="35" cy="31" r="9" fill={WEIGHS} /><circle cx="35" cy="31" r="2.5" fill="currentColor" /><path d="M6 42h36M12 8l5 27M24 8l-4 24" {...INK} /><rect x="7" y="33" width="21" height="6" rx="3" fill={MOVES} /></>,
  "🚣": <><circle cx="10" cy="27" r="8" fill={WEIGHS} /><path d="M10 27h15M25 22v10M8 40h34M39 40v3" {...INK} /><rect x="27" y="32" width="13" height="6" rx="3" fill={MOVES} /></>,
  "💪": <><path d="M13 42V9M7 42h33M29 18v12" {...INK} /><rect x="9" y="8" width="8" height="21" rx="4" fill={MOVES} /><path d="M17 24h12" {...INK} /><rect x="31" y="14" width="8" height="20" rx="3" fill={WEIGHS} /></>,
  "⬇": <><path d="M9 43V6h30v37M24 6v9M11 20q13-9 26 0" {...INK} /><rect x="16" y="31" width="16" height="6" rx="3" fill={MOVES} /><rect x="16" y="39" width="16" height="5" rx="2.5" fill={WEIGHS} /></>,
  "↔": <><path d="M9 43V13M9 28h16M25 23v10M6 43h36" {...INK} /><rect x="5" y="9" width="9" height="13" rx="3" fill={WEIGHS} /><rect x="29" y="33" width="13" height="6" rx="3" fill={MOVES} /></>,
  "⬆": <><path d="M7 12h34M17 12v12M31 12v12M24 43V28M16 43h16" {...INK} /><rect x="3" y="5" width="7" height="14" rx="3" fill={WEIGHS} /><rect x="38" y="5" width="7" height="14" rx="3" fill={WEIGHS} /><rect x="14" y="25" width="20" height="7" rx="3.5" fill={MOVES} /></>,
  "🦵": <><path d="M6 43h36M12 43 38 14" {...INK} /><rect x="-3.5" y="-10" width="7" height="20" rx="3" fill={WEIGHS} transform="translate(34 10) rotate(42)" /><path d="M18 21l11 10" stroke={MOVES} strokeWidth="7" strokeLinecap="round" /><path d="M9 29v14" {...INK} /></>,
  "🦿": <><path d="M16 43V28M9 43h16M30 24l9 11" {...INK} /><rect x="8" y="21" width="24" height="7" rx="3.5" fill={MOVES} /><rect x="8" y="6" width="7" height="19" rx="3.5" fill={MOVES} /><circle cx="39" cy="35" r="5.5" fill={WEIGHS} /></>,
  "🔁": <><path d="M10 43V31M33 43V31M36 26 42 13" {...INK} /><rect x="5" y="25" width="33" height="7" rx="3.5" fill={MOVES} /><circle cx="41" cy="12" r="5.5" fill={WEIGHS} /></>,
  "🪢": <><path d="M8 43V6M40 43V6M8 6h32M8 14l13 15M40 14 27 29" {...INK} /><circle cx="20" cy="31" r="4" fill={MOVES} /><circle cx="28" cy="31" r="4" fill={MOVES} /><rect x="4" y="34" width="8" height="9" rx="2.5" fill={WEIGHS} /><rect x="36" y="34" width="8" height="9" rx="2.5" fill={WEIGHS} /></>,
  "🏋": <><path d="M14 24h20" {...INK} strokeWidth={5} /><rect x="3" y="17" width="6" height="14" rx="3" fill={WEIGHS} /><rect x="9" y="12" width="7" height="24" rx="3" fill={MOVES} /><rect x="32" y="12" width="7" height="24" rx="3" fill={MOVES} /><rect x="39" y="17" width="6" height="14" rx="3" fill={WEIGHS} /></>,
  "🏗": <><path d="M12 43V6M36 43V6M12 6h24M7 43h34M4 22h40" {...INK} /><rect x="3" y="14" width="6" height="16" rx="3" fill={WEIGHS} /><rect x="39" y="14" width="6" height="16" rx="3" fill={WEIGHS} /><rect x="17" y="33" width="14" height="6" rx="3" fill={MOVES} /></>,
};

export function Kit({ emoji, size = 52 }: { emoji: string; size?: number }) {
  const picture = PICTURES[emoji.replace(/\ufe0f/g, "")];
  // One of their own choosing stays the emoji they chose.
  return <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden style={{ overflow: "visible" }}>{picture ?? <text x="24" y="26" fontSize="34" textAnchor="middle" dominantBaseline="middle">{emoji}</text>}</svg>;
}
