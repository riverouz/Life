import type { ReactNode } from "react";

/**
 * Little pictures for the cards, each a different shape and colour, on a 48 grid. Ten are dealt a game (duo/games/pictures.ts
 * says which), so their order never changes and new ones go at the end.
 */
export const CARD_ART: readonly ReactNode[] = [
  <path key="0" d="M24 42C10 31 5 25 5 17A10 10 0 0 1 24 12 10 10 0 0 1 43 17c0 8-5 14-19 25Z" fill="#ff5d4d" />,
  <g key="1"><circle cx={24} cy={30} r={12} fill="none" stroke="#f0a500" strokeWidth={5} /><path d="M16 6h16l-8 12Z" fill="#7cc3f7" /></g>,
  <g key="2"><path d="M8 40h32V28H8ZM13 28h22V17H13Z" fill="#ff8a6b" /><path d="M8 32q4 5 8 0t8 0 8 0 8 0" stroke="#fff" strokeWidth={3} fill="none" /><path d="M24 17V7" stroke="#1b2445" strokeWidth={3} /><circle cx={24} cy={6} r={3} fill="#ffc531" /></g>,
  <g key="3"><path d="M22 44q3-14 0-24" stroke="#c98b4b" strokeWidth={5} fill="none" /><path d="M22 20Q8 8 3 22q10-4 19-2Q24 2 40 8q-6 6-18 12 14-4 23 8-12-2-23-8Z" fill="#4fae6a" /></g>,
  <g key="4"><path d="M14 14h20q-7 14 0 26H14q7-12 0-26Z" fill="#e8752a" /><path d="M10 41h28" stroke="#1b2445" strokeWidth={4} strokeLinecap="round" /><path d="M20 9q-3-4 0-7M28 9q-3-4 0-7" stroke="#7cc3f7" strokeWidth={3} fill="none" strokeLinecap="round" /></g>,
  <path key="5" d="M31 4a20 20 0 1 0 13 28A17 17 0 0 1 31 4Z" fill="#7a6cf0" />,
  <g key="6"><circle cx={24} cy={27} r={16} fill="#d8402f" /><path d="M17 13 15 4l6 4 3-6 3 6 6-4-2 9Z" fill="#d8402f" /><circle cx={19} cy={27} r={2.6} fill="#ffdcd2" /><circle cx={27} cy={23} r={2.6} fill="#ffdcd2" /><circle cx={27} cy={32} r={2.6} fill="#ffdcd2" /></g>,
  <g key="7"><path d="M4 26q16-18 32 0-16 18-32 0Z" fill="#3f7bf6" /><path d="m34 26 11-10v20Z" fill="#3f7bf6" /><circle cx={13} cy={24} r={2.6} fill="#fff" /></g>,
  <g key="8"><circle cx={24} cy={24} r={9} fill="#ffc531" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M24 10V3" stroke="#ffc531" strokeWidth={5} strokeLinecap="round" transform={`rotate(${a} 24 24)`} />)}</g>,
  <g key="9"><path d="M24 24Q8 2 4 16t20 8Q40 2 44 16T24 24Q10 44 12 34t12-10q14 20 12 10T24 24" fill="#ff8ab0" /><path d="M24 13v24" stroke="#1b2445" strokeWidth={4} strokeLinecap="round" /></g>,
  <g key="10"><circle cx={24} cy={32} r={12} fill="#8a5a34" /><circle cx={11} cy={19} r={5} fill="#8a5a34" /><circle cx={20} cy={11} r={5} fill="#8a5a34" /><circle cx={30} cy={11} r={5} fill="#8a5a34" /><circle cx={38} cy={19} r={5} fill="#8a5a34" /></g>,
  <g key="11"><path d="M24 4C38 4 45 14 45 24H3C3 14 10 4 24 4Z" fill="#d86b9a" /><path d="M24 4c-6 5-8 12-8 20h16c0-8-2-15-8-20Z" fill="#ffd1e3" /><path d="M24 24v15a5 5 0 0 1-10 0" stroke="#1b2445" strokeWidth={4} fill="none" strokeLinecap="round" /></g>,
  <g key="12"><path d="M8 20h28v12a12 12 0 0 1-12 12h-4A12 12 0 0 1 8 32Z" fill="#3fa37a" /><path d="M36 23h3a5 5 0 0 1 0 12h-4" stroke="#3fa37a" strokeWidth={4} fill="none" /><path d="M16 14q-3-4 0-8M27 14q-3-4 0-8" stroke="#8a93ab" strokeWidth={3.500} fill="none" strokeLinecap="round" /></g>,
  <g key="13"><path d="M24 3l6 13.500 14.500 1.500-11 9.500 3.300 14.500L24 34.500 11.200 42l3.300-14.500-11-9.500L18 16.500Z" fill="#ffc531" stroke="#ffc531" strokeWidth={3} strokeLinejoin="round" /></g>,
  <g key="14"><path d="M12 30a10 10 0 0 1 1-20 13 13 0 0 1 24 3 9 9 0 0 1-1 17Z" fill="#7cc3f7" /><path d="M15 35l-3 8M25 35l-3 8M35 35l-3 8" stroke="#3f7bf6" strokeWidth={4} strokeLinecap="round" /></g>,
  <g key="15"><path d="M10 17 7 4l11 6h12L41 4l-3 13a16 15 0 1 1-28 0Z" fill="#ff8a3d" /><circle cx={18} cy={24} r={2.800} fill="#1b2445" /><circle cx={30} cy={24} r={2.800} fill="#1b2445" /><path d="M20 31q2 3 4 0 2 3 4 0" stroke="#1b2445" strokeWidth={2.500} fill="none" strokeLinecap="round" /></g>,
  <g key="16"><circle cx={13} cy={14} r={8} fill="none" stroke="#8f7bd8" strokeWidth={6} /><path d="M19 20 41 42M34 35l6-6M28 29l5-5" stroke="#8f7bd8" strokeWidth={6} strokeLinecap="round" /></g>,
  <g key="17"><path d="M9 21c0 14 7 22 15 22s15-8 15-22c0-5-4-7-8-6l-7 2-7-2c-4-1-8 1-8 6Z" fill="#ff5d4d" /><path d="M24 17q0-8 5-13" stroke="#8a5a34" strokeWidth={4} fill="none" strokeLinecap="round" /><path d="M28 11q7-7 13-3-4 7-13 3Z" fill="#5cb583" /></g>,
  <g key="18"><path d="M4 12h40v26a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z" fill="#fff3dc" /><path d="m4 12 20 17 20-17Z" fill="#ffd873" stroke="#e0a565" strokeWidth={2.500} strokeLinejoin="round" /><path d="M24 28c-4-3-6-5-6-7.500a3 3 0 0 1 6-1 3 3 0 0 1 6 1C30 23 28 25 24 28Z" fill="#ff5d4d" /></g>,
  <g key="19"><ellipse cx={24} cy={17} rx={13} ry={15} fill="#5cb583" /><path d="m21 31-2 4h10l-2-4Z" fill="#3fa37a" /><path d="M24 35q-6 5 0 9" stroke="#8a93ab" strokeWidth={3} fill="none" strokeLinecap="round" /><path d="M18 9q-3 3-3 7" stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7} /></g>,
  <g key="20"><path d="M6 26h36l-6 14H12Z" fill="#c9432f" /><path d="M23 4v20H8Z" fill="#7cc3f7" /><path d="M27 9v15h13Z" fill="#ffc531" /></g>,
  <g key="21"><path d="M24 20v24" stroke="#3fa37a" strokeWidth={5} strokeLinecap="round" /><path d="M24 38Q13 38 10 28q11 0 14 10ZM24 40q11 0 14-10-11 0-14 10Z" fill="#3fa37a" /><path d="M12 6q6 2 12 8 6-6 12-8 2 18-12 18T12 6Z" fill="#8f7bd8" /></g>,
  <g key="22"><path d="M17 36V9l24-5v27" stroke="#1b2445" strokeWidth={4.500} fill="none" strokeLinejoin="round" /><ellipse cx={11} cy={37} rx={7} ry={5.500} fill="#1b2445" /><ellipse cx={35} cy={32} rx={7} ry={5.500} fill="#1b2445" /></g>,
  <g key="23"><rect x={3} y={13} width={42} height={28} rx={7} fill="#1b2445" /><path d="M15 13l3-6h12l3 6Z" fill="#1b2445" /><circle cx={24} cy={27} r={9.500} fill="#7cc3f7" /><circle cx={24} cy={27} r={4.500} fill="#1b2445" /><circle cx={38} cy={20} r={2.500} fill="#ff5d4d" /></g>,
  <g key="24"><path d="M4 32 9 12l9 9 6-15 6 15 9-9 5 20Z" fill="#ffb02e" /><rect x={5} y={34} width={38} height={8} rx={3} fill="#f0a500" /><circle cx={24} cy={26} r={3.500} fill="#d8402f" /></g>,
  <g key="25"><path d="M6 27a18 18 0 0 1 36 0Z" fill="#ff5d4d" /><path d="M18 27h12l-2 13a4 4 0 0 1-8 0Z" fill="#fff3dc" /><circle cx={15} cy={20} r={3} fill="#fff" /><circle cx={25} cy={15} r={3.500} fill="#fff" /><circle cx={34} cy={22} r={2.800} fill="#fff" /></g>,
  <g key="26"><path d="M7 22 24 6l17 16v20H7Z" fill="#7cc3f7" /><path d="M3 23 24 4l21 19" stroke="#c9432f" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M19 42V29h10v13Z" fill="#8a5a34" /></g>,
  <g key="27"><path d="M3 12h42L24 44Z" fill="#5cb583" /><path d="M8 14h32L24 38Z" fill="#ff5d4d" /><path d="M18 19v3M29 19v3M24 27v3" stroke="#1b2445" strokeWidth={3} strokeLinecap="round" /></g>,
  <g key="28"><path d="M11 36a13 16 0 0 1 26 0Z" fill="#3fa37a" /><circle cx={37} cy={20} r={7} fill="#8fd0a0" /><circle cx={39} cy={18} r={1.800} fill="#1b2445" /><path d="M14 36v6M33 36v6" stroke="#8fd0a0" strokeWidth={6} strokeLinecap="round" /><path d="M18 29h12M24 22v13" stroke="#8fd0a0" strokeWidth={2.500} /></g>,
  <g key="29"><path d="M12 22h24l-3 22H15Z" fill="#7cc3f7" /><path d="M8 22a7 7 0 0 1 5-11 11 11 0 0 1 22 0 7 7 0 0 1 5 11Z" fill="#fff" stroke="#cfd8ee" strokeWidth={2} /><path d="M19 27l1 13M29 27l-1 13" stroke="#3f7bf6" strokeWidth={3} strokeLinecap="round" /><circle cx={24} cy={8} r={3.500} fill="#ff5d4d" /></g>,
];
