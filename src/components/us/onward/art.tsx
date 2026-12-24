/** The pictures of the way ahead: the house, the sea, a hanger, two cards. Flat, in the colours of the rest. */
export function HouseArt({ lit = 1, size }: { lit?: number; size?: number }) {
  const on = (k: number) => (lit > k ? "#ffd873" : "var(--on-pane)");
  return (
    <svg viewBox="0 0 200 132" width={size} aria-hidden>
      <path d="M0 116Q60 96 120 108T200 102V132H0Z" fill="var(--u-grass)" />
      <rect x={134} y={24} width={14} height={30} rx={3} fill="#d8745c" />
      <path d="M50 60h108v54H50Z" fill="var(--on-wall)" /><path d="M40 64L100 18q4-3 8 0l60 46q4 6-4 6H44q-8 0-4-6Z" fill="#e8694f" />
      <rect x={92} y={76} width={26} height={38} rx={13} fill="#3f7bf6" /><circle cx={112} cy={98} r={2.4} fill="#ffd873" />
      <rect x={62} y={78} width={20} height={20} rx={5} fill={on(0)} /><rect x={128} y={78} width={20} height={20} rx={5} fill={on(0.45)} /><circle cx={104} cy={48} r={9} fill={on(0.8)} />
      <path d="M72 78v20M62 88h20M138 78v20M128 88h20" stroke="var(--on-wall)" strokeWidth={2.5} />
      <circle cx={30} cy={92} r={17} fill="#3fa37a" /><path d="M30 92v24" stroke="#2c7d5b" strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
}
export function SeaArt() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <rect width={360} height={190} fill="var(--on-air)" /><circle cx={288} cy={50} r={26} fill="var(--u-orb)" />
      <path d="M0 112Q45 102 90 112T180 112 270 112 360 112V190H0Z" fill="var(--on-sea)" /><path d="M0 140Q45 130 90 140T180 140 270 140 360 140V190H0Z" fill="var(--on-sea-2)" />
      <path d="M-10 190Q60 150 150 172T370 168V200H-10Z" fill="var(--on-sand)" />
      <g transform="translate(-30 2)"><path d="M322 170Q318 120 332 92" stroke="#b9743a" strokeWidth={9} strokeLinecap="round" fill="none" /><path d="M332 92Q300 78 282 96 306 92 332 92ZM332 92Q352 66 372 82 352 84 332 92ZM332 92Q322 62 296 62 314 74 332 92ZM332 92Q360 96 366 118 350 102 332 92Z" fill="#3fa37a" /></g>
    </svg>
  );
}
export const HangerArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><path d="M27 15a5.5 5.5 0 1 1 7 6q-2 1-2 4" fill="none" stroke="var(--u-ink)" strokeWidth={4} strokeLinecap="round" /><path d="M32 25L56 41H8Z" fill="none" stroke="var(--u-ink)" strokeWidth={4} strokeLinejoin="round" /><path d="M20 38h24l5 20q-17 4-34 0Z" fill="#ff5d4d" /><path d="M19 45h26M17.5 52h29" stroke="#fff" strokeWidth={3.5} /></svg>;
export const VoteArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><rect x={7} y={14} width={27} height={38} rx={7} fill="#3f7bf6" transform="rotate(-10 20 33)" /><rect x={30} y={13} width={27} height={38} rx={7} fill="#ffc531" transform="rotate(10 43 32)" /><path d="M14 33l5 5 9-10" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M44 38c-6-4-8-7-8-9.500a4 4 0 0 1 8-1.5 4 4 0 0 1 8 1.500c0 2.5-2 5.5-8 9.500Z" fill="#ff5d4d" /></svg>;
export const SailArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><path d="M31 8v36" stroke="var(--u-ink)" strokeWidth={4} strokeLinecap="round" /><path d="M34 11Q54 24 52 40H34Z" fill="#ff5d4d" /><path d="M28 17Q14 28 12 40h16Z" fill="#ffc531" /><path d="M8 45h48q-4 12-14 12H21Q11 57 8 45Z" fill="#3f7bf6" /></svg>;
export const TimeArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><rect x={5} y={16} width={46} height={33} rx={7} fill="#ff9db0" /><path d="M8 19L25 34q3 2 6 0L48 19" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" /><circle cx={47} cy={45} r={13} fill="var(--u-dock)" /><path d="M47 38v7l5 3" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>;
export const RingsArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><circle cx={24} cy={39} r={15} fill="none" stroke="#ffb21f" strokeWidth={6} /><circle cx={41} cy={39} r={15} fill="none" stroke="#3f7bf6" strokeWidth={6} /><path d="M35 28a15 15 0 0 1 3.500 7" fill="none" stroke="#ffb21f" strokeWidth={6} /><path d="M24 25l-7-8 4-5h7l4 5Z" fill="#ff5d4d" /><path d="M17 17h15" stroke="#fff" strokeWidth={2.500} /></svg>;
export const TwoArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><path d="M32 6a26 26 0 0 0 0 52Z" fill="#ffc531" /><path d="M32 6a26 26 0 0 1 0 52Z" fill="#3f7bf6" /><path d="M20 33l9 9 16-19" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const NumsArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><rect x={7} y={32} width={14} height={24} rx={5} fill="#ffc531" /><rect x={25} y={10} width={14} height={46} rx={5} fill="#ff5d4d" /><rect x={43} y={22} width={14} height={34} rx={5} fill="#3f7bf6" /></svg>;
export const FlagArt = ({ size = 48 }: { size?: number }) => <svg viewBox="0 0 64 64" width={size} aria-hidden><path d="M4 56Q18 34 32 34T60 56Z" fill="#3fa37a" /><path d="M32 36V8" stroke="var(--u-ink)" strokeWidth={4.500} strokeLinecap="round" /><path d="M34 8l20 8-20 8Z" fill="#ff5d4d" /></svg>;
