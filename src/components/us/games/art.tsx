import type { GameKind } from "@/lib/duo/types";
const Y = "#ffc531", B = "#3f7bf6", N = "#1b2445", R = "#ff5d4d", G = "#35b679";
/** One small drawing per game, all on a 48 grid. */
export function GameArt({ kind, size = 56 }: { kind: GameKind; size?: number }) {
  const art: Record<GameKind, React.ReactNode> = {
    four: <>{[[8, 40, B], [24, 40, Y], [40, 40, B], [8, 24, Y], [24, 24, B], [24, 8, Y]].map(([x, y, c]) => <circle key={`${x}${y}`} cx={x} cy={y} r={7} fill={c as string} />)}</>,
    dots: <><path d="M8 8h16v16H8Z" fill={Y} /><path d="M24 24h16v16H24Z" fill={B} /><path d="M8 8h16v16H8ZM24 24h16v16H24ZM24 8h16" stroke="var(--u-ink)" strokeWidth={4} fill="none" strokeLinecap="round" />{[8, 24, 40].flatMap((x) => [8, 24, 40].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={4} fill="var(--u-ink)" />))}</>,
    pairs: <><rect x={3} y={9} width={24} height={32} rx={7} fill={Y} transform="rotate(-9 15 25)" /><rect x={21} y={8} width={24} height={32} rx={7} fill={B} transform="rotate(7 33 24)" /><path d="M33 31c-5-4-7-6-7-9a3.6 3.6 0 0 1 7-1.2 3.6 3.6 0 0 1 7 1.2c0 3-2 5-7 9Z" fill="#fff" transform="rotate(7 33 24)" /></>,
    draw: <><path d="M5 38q6-20 14-8t12-6 10-8" stroke={R} strokeWidth={5} fill="none" strokeLinecap="round" /><path d="m27 25 13-19 5 4-13 19-7 3Z" fill={Y} stroke={N} strokeWidth={3} strokeLinejoin="round" /></>,
    meld: <><path d="M3 10h24v15H15l-6 6v-6H3Z" fill={Y} stroke={Y} strokeWidth={4} strokeLinejoin="round" /><path d="M45 18H23v15h11l5 6v-6h6Z" fill={B} stroke={B} strokeWidth={4} strokeLinejoin="round" /></>,
    tug: <><path d="M2 26h44" stroke="#c98b4b" strokeWidth={5} strokeDasharray="7 3" /><path d="m22 23-6 18 7-4 5 6 2-20Z" fill={R} /><circle cx={7} cy={24} r={7} fill={Y} /><circle cx={41} cy={24} r={7} fill={B} /></>,
    know: <><circle cx={15} cy={27} r={12} fill={Y} /><circle cx={33} cy={27} r={12} fill={B} /><path d="M10 27q2-3 4 0M17 27q2-3 4 0M28 27q2-3 4 0M35 27q2-3 4 0" stroke={N} strokeWidth={2.6} fill="none" strokeLinecap="round" /><path d="M20 9q0-5 4.5-5t4.5 4.5q0 3-4.5 5" stroke={R} strokeWidth={4} fill="none" strokeLinecap="round" /><circle cx={24.5} cy={19} r={2.4} fill={R} /></>,
    lines: <><path d="M4 6h21q4 0 4 4v9q0 4-4 4H15l-7 6v-6H7q-4 0-4-4v-9q0-4 1-4Z" fill={Y} /><path d="M44 21H24q-4 0-4 4v8q0 4 4 4h9l7 6v-6h1q4 0 4-4v-8q0-4-1-4Z" fill={B} /><path d="M9 12.5h13M9 17h8" stroke={N} strokeWidth={2.8} strokeLinecap="round" /><path d="M26 27h13M31 31.5h8" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" /></>,
    wave: <><path d="M6 34a18 18 0 0 1 36 0" fill="none" stroke={B} strokeWidth={7} strokeLinecap="round" /><path d="M16 18a18 18 0 0 1 16 0" fill="none" stroke={Y} strokeWidth={7} strokeLinecap="round" /><line x1={24} y1={34} x2={32} y2={16} stroke={R} strokeWidth={4} strokeLinecap="round" /><circle cx={24} cy={34} r={4.5} fill={N} /></>,
    corpse: <><rect x={8} y={6} width={32} height={17} rx={6} fill={Y} /><rect x={8} y={25} width={32} height={17} rx={6} fill={B} /><line x1={4} y1={24} x2={44} y2={24} stroke={N} strokeWidth={2.5} strokeDasharray="4 4" /><circle cx={19} cy={15} r={2.5} fill={N} /><circle cx={29} cy={15} r={2.5} fill={N} /></>,
    wordlock: <><rect x={6} y={9} width={16} height={14} rx={4} fill={G} /><rect x={26} y={9} width={16} height={14} rx={4} fill={Y} /><rect x={6} y={26} width={16} height={14} rx={4} fill={B} /><rect x={26} y={26} width={16} height={14} rx={4} fill={R} /></>,
    hearts: <><rect x={6} y={6} width={36} height={36} rx={8} fill="#eef3ff" stroke={B} strokeWidth={3} /><path d="M24 33c-7-5-10-8-10-12a5 5 0 0 1 10-2.5A5 5 0 0 1 34 21c0 4-3 7-10 12Z" fill={R} /></>,
    snap: <><rect x={5} y={12} width={38} height={28} rx={7} fill={Y} stroke={N} strokeWidth={2.6} /><circle cx={24} cy={26} r={8} fill={B} stroke="#fff" strokeWidth={2.5} /><rect x={16} y={7} width={16} height={6} rx={3} fill={N} /></>,
    flip: <><circle cx={17} cy={24} r={12} fill={Y} stroke={N} strokeWidth={2.5} /><circle cx={31} cy={24} r={12} fill={B} stroke={N} strokeWidth={2.5} /></>,
  };
  return <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>{art[kind]}</svg>;
}
