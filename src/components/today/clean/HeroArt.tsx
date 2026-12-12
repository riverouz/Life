// The illustrated scene behind the countdown: a garden wedding arch under string lights,
// palms either side, rolling hills, a sandy path. Flat shapes with soft gradients, in
// three moods by the clock (day, golden hour, night). Small CSS loops bring it to life:
// clouds drift, fronds sway, bulbs twinkle, birds cross, petals fall from the arch,
// fireflies at night. Transform and opacity only; paused when the hero is off screen.
//
// Speed (Dec 12): animating a shape inside one big SVG makes the browser repaint the whole
// picture, gradients and all, on every frame. So the still scene is one SVG painted once, and
// each moving piece is its own small SVG on top, moved as a whole, which the GPU just slides.
// The stage keeps the scene's 360 x 330 shape and covers the hero like "slice" did.

import type { CSSProperties, ReactNode } from "react";

const VW = 360;
const VH = 330;

/** A moving piece: its own little SVG, placed over the scene at the same coordinates. */
function Layer({ x, y, w, h, className, style, children }: { x: number; y: number; w: number; h: number; className: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg
      className={`wh-l ${className}`}
      viewBox={`${x} ${y} ${w} ${h}`}
      style={{ left: `${(x / VW) * 100}%`, top: `${(y / VH) * 100}%`, width: `${(w / VW) * 100}%`, height: `${(h / VH) * 100}%`, ...style }}
    >
      {children}
    </svg>
  );
}

export type HeroSky = "day" | "dusk" | "night";

export function heroSkyAt(hour: number): HeroSky {
  if (hour >= 7 && hour < 16) return "day";
  if ((hour >= 16 && hour < 19) || (hour >= 5 && hour < 7)) return "dusk";
  return "night";
}

const PALETTE: Record<HeroSky, Record<string, string>> = {
  day: {
    sky0: "#9fd0ff",
    sky1: "#dceeff",
    sky2: "#fff3e4",
    sun: "#ffd36e",
    halo: "#fff1c4",
    cloud: "#ffffff",
    hill0: "#c9def7",
    hill1: "#b9e2c6",
    hill2: "#8fd0a2",
    lawn: "#6fbf88",
    path: "#f5dfba",
    pathEdge: "#e8c995",
    trunk: "#c48a55",
    leaf0: "#3e9e66",
    leaf1: "#5cc184",
    arch: "#ffffff",
    archShade: "#e3e8f5",
    bulb: "#ffcf5a",
    wire: "#7b6a5a",
  },
  dusk: {
    sky0: "#ff9f8a",
    sky1: "#ffc9a3",
    sky2: "#ffeccf",
    sun: "#ff8d4d",
    halo: "#ffd2a8",
    cloud: "#fff1e6",
    hill0: "#e8b9c9",
    hill1: "#c9b9d9",
    hill2: "#9fbf9a",
    lawn: "#7fae7e",
    path: "#f4d2ae",
    pathEdge: "#e3b78c",
    trunk: "#a96f45",
    leaf0: "#3f8a5e",
    leaf1: "#5aa877",
    arch: "#fff7f0",
    archShade: "#f0d9cf",
    bulb: "#ffd36b",
    wire: "#7a5a4a",
  },
  night: {
    sky0: "#1b2463",
    sky1: "#34358a",
    sky2: "#6b5aa6",
    sun: "#fff3cf",
    halo: "#9aa6ff",
    cloud: "#5b5fa6",
    hill0: "#3a3f8c",
    hill1: "#2e4c80",
    hill2: "#2a5b70",
    lawn: "#22505f",
    path: "#8f86b8",
    pathEdge: "#6f689c",
    trunk: "#6c4f55",
    leaf0: "#1f5a58",
    leaf1: "#2d7468",
    arch: "#e8ecff",
    archShade: "#b8bfe6",
    bulb: "#ffd56b",
    wire: "#2a2550",
  },
};

function palmGeo(x: number, base: number, h: number, flip: number) {
  const top = base - h;
  const lean = 10 * flip;
  return { top, lean, hub: x + lean, len: h * 0.55 };
}

/** The trunk, painted with the still scene. */
function PalmTrunk({ x, base, h, flip = 1, p }: { x: number; base: number; h: number; flip?: number; p: Record<string, string> }) {
  const { top, lean } = palmGeo(x, base, h, flip);
  return (
    <g>
      <path d={`M ${x - 5} ${base} Q ${x + lean * 0.4} ${base - h * 0.55} ${x + lean - 2} ${top} L ${x + lean + 3} ${top} Q ${x + lean * 0.4 + 6} ${base - h * 0.55} ${x + 5} ${base} Z`} fill={p.trunk} />
      {[0.2, 0.38, 0.56, 0.74].map((k) => (
        <path key={k} d={`M ${x - 4 + lean * k * 0.9} ${base - h * k} q 5 -3 9 0`} stroke="#00000022" strokeWidth="1.4" fill="none" />
      ))}
    </g>
  );
}

/** The fronds, a layer of their own that sways around the top of the trunk. */
function PalmFronds({ x, base, h, flip = 1, p }: { x: number; base: number; h: number; flip?: number; p: Record<string, string> }) {
  const { top, hub, len } = palmGeo(x, base, h, flip);
  const fronds = [-150, -115, -80, -45, -10, 25];
  const lx = hub - len - 6;
  const ly = top - len * 0.5 - 18;
  const lw = len * 2 + 12;
  const lh = len * 1.4 + 24;
  return (
    <Layer
      x={lx}
      y={ly}
      w={lw}
      h={lh}
      className="wh-sway"
      style={{ transformOrigin: `${((hub - lx) / lw) * 100}% ${((top - ly) / lh) * 100}%`, animationDelay: `${flip * -1.7}s` }}
    >
      {fronds.map((a, i) => {
        const rad = ((a * flip + (flip < 0 ? 180 : 0)) * Math.PI) / 180;
        const ex = hub + Math.cos(rad) * len;
        const ey = top + Math.sin(rad) * len * 0.5 + len * 0.28;
        const mx = hub + Math.cos(rad) * len * 0.5;
        const my = top + Math.sin(rad) * len * 0.5 - 8;
        return <path key={a} d={`M ${hub} ${top} Q ${mx} ${my - 6} ${ex} ${ey} Q ${mx} ${my + 6} ${hub} ${top} Z`} fill={i % 2 ? p.leaf1 : p.leaf0} />;
      })}
    </Layer>
  );
}

const STARS = [
  [40, 30], [92, 18], [150, 44], [204, 22], [252, 52], [318, 30], [120, 80], [300, 86], [64, 92], [180, 70],
] as const;
const PETALS = [
  [252, 186, "#ff8fb1", 0],
  [292, 180, "#ffd0dc", 2.2],
  [270, 172, "#ff5a7a", 4.1],
  [300, 200, "#ffffff", 5.6],
] as const;
const FLIES = [
  [60, 270], [130, 284], [200, 262], [300, 276], [90, 250],
] as const;
const PALMS = [
  { x: 26, base: 262, h: 112, flip: 1 },
  { x: 338, base: 256, h: 140, flip: -1 },
] as const;

export function HeroArt({ sky, rtl = false }: { sky: HeroSky; rtl?: boolean }) {
  const p = PALETTE[sky];
  const night = sky === "night";
  const glow = night || sky === "dusk";
  // Lights hang on a wire between the palms; drawn as a sagging curve with bulbs along it.
  const wire = (t: number) => {
    const x = 36 + 290 * t;
    const y = 150 - 30 * t + 40 * 4 * t * (1 - t);
    return [x, y] as const;
  };
  const bulbs = Array.from({ length: 13 }, (_, i) => wire((i + 0.5) / 13));
  const sunY = sky === "dusk" ? 118 : 70;
  return (
    <div className="wh-art" aria-hidden>
      <div className="wh-stage" data-flip={rtl ? "1" : undefined}>
        {/* The still scene: painted once. */}
        <svg className="wh-base" viewBox={`0 0 ${VW} ${VH}`}>
          <defs>
            <linearGradient id="wh-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={p.sky0} />
              <stop offset="0.55" stopColor={p.sky1} />
              <stop offset="1" stopColor={p.sky2} />
            </linearGradient>
            <radialGradient id="wh-halo">
              <stop offset="0" stopColor={p.halo} stopOpacity="0.9" />
              <stop offset="1" stopColor={p.halo} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="wh-bulb">
              <stop offset="0" stopColor={p.bulb} stopOpacity="0.9" />
              <stop offset="1" stopColor={p.bulb} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="wh-path" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={p.pathEdge} />
              <stop offset="1" stopColor={p.path} />
            </linearGradient>
          </defs>
          <rect width={VW} height={VH} fill="url(#wh-sky)" />
          {/* Sun or moon. */}
          <circle cx="226" cy={sunY} r="58" fill="url(#wh-halo)" />
          <circle cx="226" cy={sunY} r={night ? 18 : 24} fill={p.sun} />
          {night && <circle cx="234" cy="64" r="16" fill={p.sky1} />}
          {/* Hills, back to front. */}
          <path d="M 0 196 C 60 168 120 172 180 186 C 240 200 300 170 360 178 L 360 330 L 0 330 Z" fill={p.hill0} />
          <path d="M 0 218 C 70 196 140 206 200 214 C 260 222 310 200 360 206 L 360 330 L 0 330 Z" fill={p.hill1} />
          <path d="M 0 246 C 90 226 170 236 250 240 C 300 242 330 232 360 236 L 360 330 L 0 330 Z" fill={p.hill2} />
          <path d="M 0 268 C 100 256 220 262 360 258 L 360 330 L 0 330 Z" fill={p.lawn} />
          {/* The path up to the arch. */}
          <path d="M 150 330 C 190 296 214 270 262 246 L 282 246 C 248 274 236 300 222 330 Z" fill="url(#wh-path)" />
          {/* Wedding arch with a flower garland. */}
          <g>
            <ellipse cx="272" cy="247" rx="40" ry="6" fill="#00000018" />
            <path d="M 240 246 L 240 196 A 32 32 0 0 1 304 196 L 304 246 L 296 246 L 296 197 A 24 24 0 0 0 248 197 L 248 246 Z" fill={p.arch} />
            <path d="M 296 246 L 296 197 A 24 24 0 0 0 290 181 L 297 176 A 32 32 0 0 1 304 196 L 304 246 Z" fill={p.archShade} />
            {[
              [242, 214, "#ff8fb1"], [244, 200, "#ffffff"], [248, 188, "#ff5a7a"], [256, 178, "#ffd0dc"], [266, 172, "#ff8fb1"],
              [278, 171, "#ffffff"], [289, 175, "#ff5a7a"], [297, 184, "#ff8fb1"], [301, 196, "#ffd0dc"], [302, 210, "#ff5a7a"],
            ].map(([x, y, c], i) => (
              <g key={i}>
                <ellipse cx={(x as number) + (i % 2 ? 5 : -5)} cy={(y as number) + 3} rx="5" ry="2.6" fill="#4caf72" transform={`rotate(${i * 30} ${x} ${y})`} />
                <circle cx={x as number} cy={y as number} r={i % 3 ? 5 : 6} fill={c as string} />
                <circle cx={x as number} cy={y as number} r="1.6" fill="#ffd66b" />
              </g>
            ))}
          </g>
          {PALMS.map((m) => (
            <PalmTrunk key={m.x} x={m.x} base={m.base} h={m.h} flip={m.flip} p={p} />
          ))}
          {/* String lights. */}
          <path d={`M 36 150 Q 181 215 326 120`} stroke={p.wire} strokeWidth="1.2" fill="none" opacity="0.8" />
          {bulbs.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y + 4} r="2.6" fill={p.bulb} />
          ))}
          {/* Flower bushes in front. */}
          {[
            [70, 292], [110, 300], [312, 298],
          ].map(([x, y], i) => (
            <g key={i}>
              <ellipse cx={x} cy={y} rx="22" ry="12" fill={p.leaf0} />
              <ellipse cx={x + 8} cy={y - 4} rx="14" ry="9" fill={p.leaf1} />
              <circle cx={x - 8} cy={y - 6} r="3" fill="#ff8fb1" />
              <circle cx={x + 4} cy={y - 10} r="3" fill="#ffffff" />
              <circle cx={x + 14} cy={y - 4} r="3" fill="#ff5a7a" />
            </g>
          ))}
        </svg>

        {/* What moves, each piece its own layer. */}
        {night &&
          STARS.map(([x, y], i) => (
            <Layer key={`s${i}`} x={x - 3} y={y - 3} w={6} h={6} className="wh-twinkle" style={{ animationDelay: `${(i * 0.73) % 3}s` }}>
              <circle cx={x} cy={y} r={i % 3 ? 1.1 : 1.7} fill="#ffffff" />
            </Layer>
          ))}
        <Layer x={24} y={30} w={300} h={106} className="wh-drift" style={{ opacity: night ? 0.35 : 0.9 }}>
          <g fill={p.cloud}>
            <path d="M 252 54 a 12 12 0 0 1 22 -6 a 15 15 0 0 1 27 6 a 10 10 0 0 1 2 20 h -48 a 10 10 0 0 1 -3 -20 z" />
            <path d="M 40 112 a 9 9 0 0 1 16 -5 a 12 12 0 0 1 22 4 a 8 8 0 0 1 1 15 h -38 a 7 7 0 0 1 -1 -14 z" opacity="0.8" />
          </g>
        </Layer>
        {!night &&
          [
            { d: "M 1 4 q 4 -4 8 0 q 4 -4 8 0", delay: "-4s", by: "0px" },
            { d: "M 1 4 q 3 -3 6 0 q 3 -3 6 0", delay: "-11s", by: "30px" },
          ].map((b, i) => (
            <Layer key={`b${i}`} x={0} y={0} w={18} h={6} className="wh-bird" style={{ animationDelay: b.delay, ["--by" as string]: b.by }}>
              <path d={b.d} fill="none" stroke={sky === "dusk" ? "#7a4a4a" : "#4a5a7a"} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
            </Layer>
          ))}
        {PALMS.map((m) => (
          <PalmFronds key={m.x} x={m.x} base={m.base} h={m.h} flip={m.flip} p={p} />
        ))}
        {glow &&
          bulbs.map(([x, y], i) => (
            <Layer key={`g${i}`} x={x - 9} y={y - 5} w={18} h={18} className="wh-twinkle" style={{ animationDelay: `${(i * 0.41) % 2.4}s` }}>
              <circle cx={x} cy={y + 4} r="9" fill="url(#wh-bulb)" />
              <circle cx={x} cy={y + 4} r="2.6" fill={p.bulb} />
            </Layer>
          ))}
        {/* Petals drifting down from the garland. */}
        {PETALS.map(([x, y, c, d], i) => (
          <Layer key={`p${i}`} x={x - 3} y={y - 2} w={6} h={4} className="wh-petal" style={{ animationDelay: `${-d}s` }}>
            <ellipse cx={x} cy={y} rx="2.6" ry="1.6" fill={c} />
          </Layer>
        ))}
        {night &&
          FLIES.map(([x, y], i) => (
            <Layer key={`f${i}`} x={x - 3} y={y - 3} w={6} h={6} className="wh-fly" style={{ animationDelay: `${-i * 1.3}s` }}>
              <circle cx={x} cy={y} r="1.8" fill="#fff3a6" />
            </Layer>
          ))}
      </div>
    </div>
  );
}
