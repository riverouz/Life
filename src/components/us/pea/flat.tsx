import type { Role } from "@/lib/duo/types";
import type { Face } from "./pea";

/**
 * The same two, drawn flat. Only for a phone that can't draw them as bodies.
 */

const INK = "#1b2445";
const SKIN = { bride: ["#ffc531", "#f0a500"], groom: ["#3f7bf6", "#2456c9"] } as const;
const HEART = "M0 6C-7 1-10-2-10-6A5 5 0 0 1 0-8 5 5 0 0 1 10-6C10-2 7 1 0 6Z";
const line = { stroke: INK, strokeWidth: 4, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Eye({ x, kind, look }: { x: number; kind: string; look: number }) {
  switch (kind) {
    case "arc": return <path d={`M${x - 8}-85q8-11 16 0`} {...line} />;
    case "shut": return <path d={`M${x - 8}-90q8 9 16 0`} {...line} />;
    case "tight": return <path d={x < 0 ? `M${x - 6}-94l12 6-12 6` : `M${x + 6}-94l-12 6 12 6`} {...line} />;
    case "heart": return <path d={HEART} transform={`translate(${x} -86)`} fill="#ff5d4d" />;
    case "wide": return (<><circle cx={x} cy={-88} r={11.5} fill="#fff" /><circle cx={x} cy={-88} r={4} fill={INK} /></>);
    default: return (
      <g className="bean-eye">
        <ellipse cx={x} cy={-88} rx={8.5} ry={10.5} fill="#fff" />
        <circle cx={x + look} cy={-87} r={5} fill={INK} />
      </g>
    );
  }
}

const LOOKS: Record<Face, { eyes: [string, string]; mouth: string; brow?: boolean }> = {
  calm: { eyes: ["open", "open"], mouth: "smile" },
  look: { eyes: ["open", "open"], mouth: "o" },
  happy: { eyes: ["arc", "arc"], mouth: "smile" },
  laugh: { eyes: ["arc", "arc"], mouth: "laugh" },
  love: { eyes: ["heart", "heart"], mouth: "laugh" },
  kiss: { eyes: ["shut", "shut"], mouth: "kiss" },
  wink: { eyes: ["open", "shut"], mouth: "smile" },
  shock: { eyes: ["wide", "wide"], mouth: "o" },
  cry: { eyes: ["shut", "shut"], mouth: "sad" },
  sad: { eyes: ["open", "open"], mouth: "sad", brow: true },
  grumpy: { eyes: ["open", "open"], mouth: "flat", brow: true },
  sleep: { eyes: ["shut", "shut"], mouth: "tiny" },
  cool: { eyes: ["shades", "shades"], mouth: "smile" },
  strong: { eyes: ["arc", "arc"], mouth: "grit" },
  grit: { eyes: ["tight", "tight"], mouth: "grit" },
};

function Mouth({ kind }: { kind: string }) {
  switch (kind) {
    case "laugh": return (<><path d="M-13-74h26q-2 17-13 17t-13-17Z" fill={INK} /><path d="M-6-60q6-6 12 0-6 5-12 0Z" fill="#ff6b6b" /></>);
    case "grit": return (<><rect x={-13} y={-76} width={26} height={11} rx={5} fill="#fff" stroke={INK} strokeWidth={3.5} /><path d="M-4-76v11M5-76v11" stroke={INK} strokeWidth={2.5} /></>);
    case "o": return <ellipse cx={0} cy={-66} rx={6} ry={8} fill={INK} />;
    case "sad": return <path d="M-8-63q8-9 16 0" {...line} />;
    case "flat": return <path d="M-8-66h16" {...line} />;
    case "tiny": return <path d="M-4-67q4 4 8 0" {...line} />;
    case "kiss": return <path d={HEART} transform="translate(2 -65) scale(.75)" fill="#ff5d4d" />;
    default: return <path d="M-8-70q8 8 16 0" {...line} />;
  }
}

/** Drawn at the feet: (0,0) is the ground under it. About 96 wide and 150 tall. */
export function BeanShape({ role, face = "calm", look = 0, legs = true, pull = false }: { role: Role; face?: Face; look?: number; legs?: boolean; pull?: boolean }) {
  const [body, shade] = SKIN[role];
  const f = LOOKS[face];
  const arm = { stroke: shade, strokeWidth: 12, fill: "none", strokeLinecap: "round" } as const;
  return (
    <>
      {legs && <path d="M-18-14V-3h-9M18-14V-3h9" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      <path d="M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z" fill={body} />
      <path d="M-46-54C-45-22-30-10 0-10S45-22 46-54C38-30 24-24 0-24S-38-30-46-54Z" fill={shade} />
      {role === "bride"
        ? <g fill={shade}><path d="M-4-128q-16-20-2-26 12 2 6 26Z" /><path d="M0-128q14-18 24-8-2 12-24 8Z" /></g>
        : <path d="M-22-124q6-16 16-6 6-16 14-3 12-9 14 8-20-9-44 1Z" fill={shade} />}
      <circle cx={-31} cy={-72} r={6} fill="#ff8a6b" opacity={0.75} />
      <circle cx={33} cy={-72} r={6} fill="#ff8a6b" opacity={0.75} />
      {face === "cool" ? (
        <path d="M-30-97h60v5h-3q-1 14-12 14t-13-14h-4q-2 14-13 14t-12-14h-3Z" fill={INK} />
      ) : (
        <><Eye x={-15} kind={f.eyes[0]} look={look} /><Eye x={17} kind={f.eyes[1]} look={look} /></>
      )}
      {f.brow && <path d={face === "sad" ? "M-24-103l14-5M26-103l-14-5" : "M-25-107l15 6M27-107l-15 6"} {...line} />}
      <Mouth kind={f.mouth} />
      {face === "cry" && <path d="M-27-82q-7 13 0 17 8-4 0-17ZM30-82q-7 13 0 17 8-4 0-17Z" fill="#7cc3f7" stroke={INK} strokeWidth={1.5} />}
      {face === "sleep" && <path d="M30-128h13l-13 15h13M49-146h9l-9 11h9" {...line} strokeWidth={3.5} />}
      {face === "strong" && <path d="M-42-56q-20-2-20-20 0-10 8-12M42-56q20-2 20-20 0-10-8-12" {...arm} />}
      {pull && <path d="M34-50Q48-44 56-52M30-40Q44-32 58-40" {...arm} />}
    </>
  );
}

export function FlatBean({ role, face, look, bust }: { role: Role; face?: Face; look?: number; bust: boolean }) {
  return <svg viewBox={bust ? "-62 -156 124 124" : "-66 -160 132 164"} width="100%" height="100%" style={{ display: "block", overflow: "visible" }}><BeanShape role={role} face={face} look={look} legs={!bust} /></svg>;
}
export function FlatDuo({ left, right, box, pull }: { left: Role; right: Role; box: { cx: number; cy: number; w: number; h: number }; pull: number | null }) {
  const x = pull === null ? 62 : 104, faces: [Face, Face] = pull === null ? ["calm", "happy"] : pull < -0.08 ? ["laugh", "grit"] : pull > 0.08 ? ["grit", "laugh"] : ["calm", "calm"];
  return (
    <svg viewBox={`${box.cx - box.w / 2} ${-box.cy - box.h / 2} ${box.w} ${box.h}`} width="100%" height="100%" style={{ display: "block" }}>
      {pull !== null && <><path d={`M${-x + 40}-58H${x - 40}`} stroke="#c98b4b" strokeWidth={6} strokeDasharray="10 5" /><path d={`M${pull * 58}-60l-12 34 13-7 9 12 3-36Z`} fill="#ff5d4d" /></>}
      <g transform={`translate(${-x} 0) rotate(${pull === null ? 0 : -11})`}><BeanShape role={left} face={faces[0]} look={3} pull={pull !== null} /></g>
      <g transform={`translate(${x} 0) scale(-1 1) rotate(${pull === null ? 0 : -11})`}><BeanShape role={right} face={faces[1]} look={3} pull={pull !== null} /></g>
    </svg>
  );
}
export function FlatDish({ role, sitter, state }: { role: Role; sitter: Role; state: "peek" | "sat" | "open" }) {
  const [body, shade] = SKIN[role];
  return (
    <svg viewBox="-130 -250 260 270" width="100%" height="100%" style={{ display: "block" }}>
      {state === "sat" && <g transform="translate(0 -84) scale(.9)"><BeanShape role={sitter} legs={false} face="happy" /></g>}
      <g transform={state === "sat" ? undefined : "translate(8 -30) rotate(12)"}>
        {state !== "sat" && <circle cx={0} cy={-104} r={11} fill={shade} />}
        <path d="M-96 0C-96-58-54-96 0-96S96-58 96 0Z" fill={body} />
        <path d="M-72-14C-70-48-48-70-22-78" stroke="#fff" strokeWidth={11} fill="none" strokeLinecap="round" opacity={0.7} />
      </g>
      <rect x={-112} y={-4} width={224} height={18} rx={9} fill={shade} />
    </svg>
  );
}
