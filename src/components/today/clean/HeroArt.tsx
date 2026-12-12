// The illustrated scene behind the countdown: a garden wedding arch under string lights,
// palms either side, rolling hills, a sandy path. Flat shapes with soft gradients, in
// three moods by the clock (day, golden hour, night). Small CSS loops bring it to life:
// clouds drift, fronds sway, bulbs twinkle, birds cross, petals fall from the arch,
// fireflies at night. Transform and opacity only; paused when the hero is off screen.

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

function Palm({ x, base, h, flip = 1, p }: { x: number; base: number; h: number; flip?: number; p: Record<string, string> }) {
  const top = base - h;
  const lean = 10 * flip;
  const fronds = [-150, -115, -80, -45, -10, 25];
  return (
    <g>
      <path d={`M ${x - 5} ${base} Q ${x + lean * 0.4} ${base - h * 0.55} ${x + lean - 2} ${top} L ${x + lean + 3} ${top} Q ${x + lean * 0.4 + 6} ${base - h * 0.55} ${x + 5} ${base} Z`} fill={p.trunk} />
      {[0.2, 0.38, 0.56, 0.74].map((k) => (
        <path key={k} d={`M ${x - 4 + lean * k * 0.9} ${base - h * k} q 5 -3 9 0`} stroke="#00000022" strokeWidth="1.4" fill="none" />
      ))}
      <g className="wh-sway" style={{ transformOrigin: `${x + lean}px ${top}px`, animationDelay: `${flip * -1.7}s` }}>
      {fronds.map((a, i) => {
        const rad = ((a * flip + (flip < 0 ? 180 : 0)) * Math.PI) / 180;
        const len = h * 0.55;
        const ex = x + lean + Math.cos(rad) * len;
        const ey = top + Math.sin(rad) * len * 0.5 + len * 0.28;
        const mx = x + lean + Math.cos(rad) * len * 0.5;
        const my = top + Math.sin(rad) * len * 0.5 - 8;
        return <path key={a} d={`M ${x + lean} ${top} Q ${mx} ${my - 6} ${ex} ${ey} Q ${mx} ${my + 6} ${x + lean} ${top} Z`} fill={i % 2 ? p.leaf1 : p.leaf0} />;
      })}
      </g>
    </g>
  );
}

export function HeroArt({ sky, rtl = false }: { sky: HeroSky; rtl?: boolean }) {
  const p = PALETTE[sky];
  const night = sky === "night";
  // Lights hang on a wire between the palms; drawn as a sagging curve with bulbs along it.
  const wire = (t: number) => {
    const x = 36 + 290 * t;
    const y = 150 - 30 * t + 40 * 4 * t * (1 - t);
    return [x, y] as const;
  };
  const bulbs = Array.from({ length: 13 }, (_, i) => wire((i + 0.5) / 13));
  return (
    <svg className="wh-art" viewBox="0 0 360 330" preserveAspectRatio="xMidYMid slice" aria-hidden style={rtl ? { transform: "scaleX(-1)" } : undefined}>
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
      <rect width="360" height="330" fill="url(#wh-sky)" />
      {night &&
        [
          [40, 30], [92, 18], [150, 44], [204, 22], [252, 52], [318, 30], [120, 80], [300, 86], [64, 92], [180, 70],
        ].map(([x, y], i) => <circle key={i} className="wh-twinkle" cx={x} cy={y} r={i % 3 ? 1.1 : 1.7} fill="#ffffff" style={{ animationDelay: `${(i * 0.73) % 3}s` }} />)}
      {/* Sun or moon. */}
      <circle cx="226" cy={sky === "dusk" ? 118 : 70} r="58" fill="url(#wh-halo)" />
      <circle cx="226" cy={sky === "dusk" ? 118 : 70} r={night ? 18 : 24} fill={p.sun} />
      {night && <circle cx="234" cy="64" r="16" fill={p.sky1} />}
      {/* Clouds. */}
      <g className="wh-drift" fill={p.cloud} opacity={night ? 0.35 : 0.9}>
        <path d="M 252 54 a 12 12 0 0 1 22 -6 a 15 15 0 0 1 27 6 a 10 10 0 0 1 2 20 h -48 a 10 10 0 0 1 -3 -20 z" />
        <path d="M 40 112 a 9 9 0 0 1 16 -5 a 12 12 0 0 1 22 4 a 8 8 0 0 1 1 15 h -38 a 7 7 0 0 1 -1 -14 z" opacity="0.8" />
      </g>
      {!night && (
        <g fill="none" stroke={sky === "dusk" ? "#7a4a4a" : "#4a5a7a"} strokeWidth="1.6" strokeLinecap="round" opacity="0.7">
          <path className="wh-bird" d="M 0 0 q 4 -4 8 0 q 4 -4 8 0" style={{ animationDelay: "-4s" }} />
          <path className="wh-bird" d="M 0 0 q 3 -3 6 0 q 3 -3 6 0" style={{ animationDelay: "-11s", ["--by" as string]: "30px" }} />
        </g>
      )}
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
      {/* Palms. */}
      <Palm x={26} base={262} h={112} p={p} />
      <Palm x={338} base={256} h={140} flip={-1} p={p} />
      {/* String lights. */}
      <path d={`M 36 150 Q 181 215 326 120`} stroke={p.wire} strokeWidth="1.2" fill="none" opacity="0.8" />
      {bulbs.map(([x, y], i) => (
        <g key={i}>
          {(night || sky === "dusk") && <circle className="wh-twinkle" cx={x} cy={y + 4} r="9" fill="url(#wh-bulb)" style={{ animationDelay: `${(i * 0.41) % 2.4}s` }} />}
          <circle cx={x} cy={y + 4} r="2.6" fill={p.bulb} />
        </g>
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
      {/* Petals drifting down from the garland. */}
      {[
        [252, 186, "#ff8fb1", 0],
        [292, 180, "#ffd0dc", 2.2],
        [270, 172, "#ff5a7a", 4.1],
        [300, 200, "#ffffff", 5.6],
      ].map(([x, y, c, d], i) => (
        <ellipse key={i} className="wh-petal" cx={x as number} cy={y as number} rx="2.6" ry="1.6" fill={c as string} style={{ animationDelay: `${-(d as number)}s` }} />
      ))}
      {night &&
        [
          [60, 270], [130, 284], [200, 262], [300, 276], [90, 250],
        ].map(([x, y], i) => <circle key={i} className="wh-fly" cx={x} cy={y} r="1.8" fill="#fff3a6" style={{ animationDelay: `${-i * 1.3}s` }} />)}
    </svg>
  );
}
