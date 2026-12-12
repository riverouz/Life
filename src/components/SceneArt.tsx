// Small flat illustrations behind Saqr in each tab's header card, in the tab's own colours.
// Pure SVG; the only motion is a slow float on a few pieces (CSS, transform only).

import type { SceneName } from "./ui";

const HUES: Record<SceneName, { a: string; b: string; c: string }> = {
  progress: { a: "#7356ff", b: "#b7a8ff", c: "#ffcf5a" },
  workout: { a: "#f0582f", b: "#ffb199", c: "#3b5bfd" },
  body: { a: "#2577f5", b: "#9cc6ff", c: "#ffcf5a" },
  care: { a: "#d9468c", b: "#ffb3d4", c: "#4caf72" },
  settings: { a: "#5c6584", b: "#c3c9dc", c: "#3b5bfd" },
};

export function SceneArt({ scene }: { scene: SceneName }) {
  const h = HUES[scene];
  return (
    <svg className="ph-art-svg" viewBox="0 0 150 120" aria-hidden>
      <circle cx="88" cy="62" r="52" fill={h.b} opacity="0.35" />
      <circle cx="88" cy="62" r="34" fill={h.b} opacity="0.35" />
      <ellipse cx="80" cy="112" rx="52" ry="5" fill="#1c2340" opacity="0.08" />
      {scene === "workout" && (
        <>
          <g className="ph-float" style={{ animationDelay: "-1.2s" }}>
            <g transform="rotate(-18 112 38)">
              <rect x="92" y="35" width="40" height="6" rx="3" fill="#5c6584" />
              <rect x="86" y="24" width="9" height="28" rx="3" fill={h.a} />
              <rect x="129" y="24" width="9" height="28" rx="3" fill={h.a} />
              <rect x="80" y="29" width="7" height="18" rx="2.5" fill="#ff8a6a" />
              <rect x="137" y="29" width="7" height="18" rx="2.5" fill="#ff8a6a" />
            </g>
          </g>
          <g className="ph-float" style={{ animationDelay: "-2.6s" }}>
            <circle cx="20" cy="40" r="10" fill={h.c} opacity="0.85" />
            <path d="M16 40h8M20 36v8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <path d="M10 82h22M6 90h18" stroke={h.a} strokeWidth="3" strokeLinecap="round" opacity="0.35" />
        </>
      )}
      {scene === "body" && (
        <>
          <g className="ph-float">
            <circle cx="122" cy="30" r="17" fill={h.c} />
            <circle cx="122" cy="30" r="7" fill="#fff4d2" />
            <path d="M122 47 C 122 62 104 64 96 70 C 88 76 92 88 104 90" fill="none" stroke={h.c} strokeWidth="7" strokeLinecap="round" />
            {[0, 1, 2, 3].map((i) => (
              <path key={i} d={`M${100 + i * 5} ${66 - i * 1.5}v5`} stroke="#b98818" strokeWidth="1.4" strokeLinecap="round" />
            ))}
          </g>
          <rect x="8" y="88" width="44" height="14" rx="5" fill="#ffffff" stroke={h.b} strokeWidth="2" />
          <rect x="22" y="92" width="16" height="5" rx="2" fill={h.a} opacity="0.85" />
        </>
      )}
      {scene === "care" && (
        <>
          <g className="ph-float">
            <path d="M120 52s-20-12-20-27a11 11 0 0 1 20-6.5A11 11 0 0 1 140 25c0 15-20 27-20 27Z" fill={h.a} />
            <path d="M110 22a6 6 0 0 1 6-4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.7" />
          </g>
          <g className="ph-float" style={{ animationDelay: "-2s" }}>
            <path d="M22 30s9 9.6 9 16.5a9 9 0 0 1-18 0C13 39.6 22 30 22 30Z" fill="#5ea7ff" />
          </g>
          <path d="M14 104c4-18 14-26 26-28-2 14-12 24-26 28Z" fill={h.c} />
          <path d="M136 104c-3-14-11-20-20-22 2 11 9 19 20 22Z" fill="#7fcf98" />
        </>
      )}
      {scene === "progress" && (
        <>
          {[
            [100, 70, 30],
            [116, 54, 46],
            [132, 36, 64],
          ].map(([x, y, hgt], i) => (
            <rect key={i} className="ph-rise" x={x} y={y} width="12" height={hgt} rx="4" fill={i === 2 ? h.a : h.b} style={{ animationDelay: `${120 + i * 90}ms` }} />
          ))}
          <g className="ph-float" style={{ animationDelay: "-1s" }}>
            <path d="m24 22 3.6 7.4 8.1 1.1-5.9 5.7 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.9-5.7 8.1-1.1Z" fill={h.c} />
          </g>
        </>
      )}
      {scene === "settings" && <circle cx="120" cy="30" r="10" fill={h.c} opacity="0.6" />}
    </svg>
  );
}
