"use client";

import { useId } from "react";

export type FalconMood = "idle" | "happy" | "cheer" | "sleepy" | "proud" | "worried" | "focus";
export type FalconOutfit = "none" | "groom";
export type FalconHat = "none" | "shades" | "shemagh" | "crown";

// A peregrine: slate back, dark hood, white cheeks with the "tear" stripe, barred cream belly.
const SLATE = "#62748d";
const SLATE_DK = "#38465c";
const SLATE_LT = "#8fa1b9";
const HOOD = "#232d3b";
const CREAM = "#f8eed8";
const GOLD = "#f0bb3c";
const GOLD_DK = "#b98818";

/**
 * Life's falcon. Flat shapes with a little shading. Moods change the eyes, beak,
 * wings and extras; the groom outfit adds a tuxedo front, bow tie and a rose.
 * Idle motion lives in CSS (the .falcon-* rules in globals.css).
 */
export function Falcon({
  mood = "idle",
  outfit = "none",
  size = 112,
  className = "",
  hop = 0,
  hat = "none",
}: {
  mood?: FalconMood;
  outfit?: FalconOutfit;
  size?: number;
  className?: string;
  /** Bump to make it hop (a new number each time). */
  hop?: number;
  /** Something on his head, earned with active days. */
  hat?: FalconHat;
}) {
  const uid = useId().replace(/:/g, "");
  const up = mood === "cheer";
  return (
    <svg
      key={hop}
      viewBox="0 0 160 160"
      width={size}
      height={size}
      className={`falcon falcon-${mood} ${size < 64 ? "falcon-small" : ""} ${className}`}
      data-hop={hop}
      role="img"
      aria-hidden
    >
      <defs>
        <linearGradient id={`${uid}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SLATE_LT} />
          <stop offset="1" stopColor={SLATE} />
        </linearGradient>
        <linearGradient id={`${uid}w`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={SLATE} />
          <stop offset="1" stopColor={SLATE_DK} />
        </linearGradient>
        {hat === "shemagh" && (
          <pattern id={`${uid}s`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#fbf7ef" />
            <path d="M0 3 H6 M3 0 V6" stroke="#c8323a" strokeWidth="1.4" />
          </pattern>
        )}
      </defs>

      <ellipse cx="80" cy="152" rx="32" ry="4.5" fill="#000" opacity="0.2" />

      <g className="falcon-bob">
        {/* tail */}
        <g className="falcon-tail">
          <path d="M67 118 L70 154 L90 154 L93 118Z" fill={`url(#${uid}w)`} />
          <path d="M69 132 H91 M69 142 H91 M70 150 H90" stroke={SLATE_LT} strokeWidth="2.2" opacity="0.5" strokeLinecap="round" />
        </g>

        {/* feet */}
        <g fill={GOLD} stroke={GOLD_DK} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
          <path d="M64 140 v9 M60 150 q4 -3 9 0 M64 149 v-2" fill="none" strokeWidth="3.4" stroke={GOLD} />
          <path d="M96 140 v9 M91 150 q4 -3 9 0 M96 149 v-2" fill="none" strokeWidth="3.4" stroke={GOLD} />
        </g>

        {/* body */}
        <ellipse cx="80" cy="96" rx="34" ry="44" fill={`url(#${uid}b)`} />
        <ellipse cx="80" cy="104" rx="21" ry="31" fill={CREAM} />
        <g stroke={SLATE} strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.5">
          <path d="M68 92 q4 3 8 0 M84 92 q4 3 8 0" />
          <path d="M64 103 q4 3 8 0 M76 104 q4 3 8 0 M88 103 q4 3 8 0" />
          <path d="M68 116 q4 3 8 0 M84 116 q4 3 8 0" />
          <path d="M74 128 q4 3 8 0" />
        </g>

        {outfit === "groom" && <Tux />}

        {/* wings: folded with pointed tips, or raised */}
        <g className={up ? "falcon-wing-flap" : ""} style={{ transformOrigin: "52px 70px" }}>
          <path d={up ? "M54 72 Q26 66 8 36 Q40 38 60 62Z" : "M52 66 Q36 90 44 148 L60 124 Q68 96 60 70Z"} fill={`url(#${uid}w)`} />
          <path d={up ? "M46 66 Q28 56 16 42" : "M52 80 Q48 108 50 132"} stroke={SLATE_LT} strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.55" />
        </g>
        <g className={up ? "falcon-wing-flap falcon-wing-r" : ""} style={{ transformOrigin: "108px 70px" }}>
          <path d={up ? "M106 72 Q134 66 152 36 Q120 38 100 62Z" : "M108 66 Q124 90 116 148 L100 124 Q92 96 100 70Z"} fill={`url(#${uid}w)`} />
          <path d={up ? "M114 66 Q132 56 144 42" : "M108 80 Q112 108 110 132"} stroke={SLATE_LT} strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.55" />
        </g>

        {/* head */}
        <g className="falcon-head">
          <circle cx="80" cy="56" r="28" fill={HOOD} />
          {/* white cheeks and throat */}
          <path d="M54 58 Q56 84 80 86 Q104 84 106 58 Q96 74 80 74 Q64 74 54 58Z" fill={CREAM} />
          {/* the tear stripe */}
          <path d="M65 62 q-3 12 5 21 q2 -10 -1 -21z" fill={HOOD} />
          <path d="M95 62 q3 12 -5 21 q-2 -10 1 -21z" fill={HOOD} />
          {(mood === "happy" || mood === "cheer" || mood === "proud") && (
            <>
              <ellipse cx="58" cy="68" rx="5.5" ry="3.2" fill="#f08c7c" opacity="0.55" />
              <ellipse cx="102" cy="68" rx="5.5" ry="3.2" fill="#f08c7c" opacity="0.55" />
            </>
          )}
          <Eyes mood={mood} />
          {/* hooked beak with a yellow cere */}
          <path d="M73 61 Q80 56 87 61 Q88 71 83 78 Q80 75 79 71 Q74 68 73 61Z" fill={GOLD} stroke={GOLD_DK} strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="80" cy="60.5" rx="6.2" ry="2.8" fill="#f8d65a" stroke={GOLD_DK} strokeWidth="1" />
          <circle cx="78" cy="62" r="0.9" fill={GOLD_DK} />
          <circle cx="82" cy="62" r="0.9" fill={GOLD_DK} />
          {mood === "cheer" && <path d="M76 77 Q80 87 84 77 Q80 81 76 77Z" fill="#c4553f" stroke={GOLD_DK} strokeWidth="1" />}
          {hat !== "none" && <Hat kind={hat} uid={uid} />}
        </g>

        {mood === "worried" && <path d="M110 38 q5 8 0 12 q-5 -4 0 -12z" fill="#8fd0f2" stroke="#4a95c6" strokeWidth="1" />}
        {mood === "sleepy" && (
          <g className="falcon-zz" fill="none" stroke="#d6e0ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M112 34 h9 l-9 10 h9" />
            <path d="M127 18 h6 l-6 7 h6" opacity="0.7" />
          </g>
        )}
        {(mood === "cheer" || mood === "proud") && (
          <g className="falcon-spark" fill={GOLD}>
            <path d="M26 26 l2.4 6 l6 2.4 l-6 2.4 l-2.4 6 l-2.4 -6 l-6 -2.4 l6 -2.4z" />
            <path d="M138 18 l1.8 4.5 l4.5 1.8 l-4.5 1.8 l-1.8 4.5 l-1.8 -4.5 l-4.5 -1.8 l4.5 -1.8z" />
            <circle cx="144" cy="62" r="2.4" />
            <circle cx="16" cy="70" r="2" />
          </g>
        )}
      </g>
    </svg>
  );
}

function Eyes({ mood }: { mood: FalconMood }) {
  const line = "#0e131a";
  if (mood === "happy" || mood === "proud") {
    return (
      <g stroke={mood === "proud" ? "#f4d88a" : "#f4d88a"} strokeWidth="3.4" fill="none" strokeLinecap="round">
        <path d="M60 56 q8 -9 16 0" />
        <path d="M84 56 q8 -9 16 0" />
        {mood === "proud" && <path d="M58 45 l18 5 M102 45 l-18 5" stroke="#f4d88a" strokeWidth="2.6" />}
      </g>
    );
  }
  if (mood === "sleepy") {
    return (
      <g stroke="#f4d88a" strokeWidth="3.2" fill="none" strokeLinecap="round">
        <path d="M60 56 q8 6 16 0" />
        <path d="M84 56 q8 6 16 0" />
      </g>
    );
  }
  const worried = mood === "worried";
  const focus = mood === "focus";
  const r = mood === "cheer" ? 7.2 : 6.6;
  return (
    <g>
      <g className="falcon-eyes">
        {[68, 92].map((cx, i) => (
          <g key={cx}>
            <circle cx={cx} cy="55" r={r + 2.4} fill="#f4d88a" />
            <circle cx={cx + (worried ? (i ? -1.2 : 1.2) : 0)} cy={worried ? 56.4 : 55.6} r={r} fill={line} />
            <circle cx={cx + 2.2} cy="53" r="2.3" fill="#fff" />
            <circle cx={cx - 1.8} cy="58.4" r="1.1" fill="#fff" opacity="0.85" />
          </g>
        ))}
      </g>
      <g stroke="#0b1016" strokeWidth="3.6" strokeLinecap="round" fill="none">
        {worried ? (
          <>
            <path d="M58 41 l17 -3" />
            <path d="M102 41 l-17 -3" />
          </>
        ) : focus ? (
          <>
            <path d="M58 39 l17 7" />
            <path d="M102 39 l-17 7" />
          </>
        ) : (
          <>
            <path d="M58 43 q9 -6 17 -1" />
            <path d="M102 43 q-9 -6 -17 -1" />
          </>
        )}
      </g>
    </g>
  );
}

/** Tuxedo front over the belly, a bow tie at the neck and a rose on the lapel. */
function Tux() {
  return (
    <g>
      <path d="M54 102 Q56 134 70 140 L80 114 L90 140 Q104 134 106 102 Q96 124 80 126 Q64 124 54 102Z" fill="#161a20" />
      <path d="M70 140 L80 110 L90 140 Q80 145 70 140Z" fill="#fff" />
      <path d="M80 116 v22" stroke="#d7dbe0" strokeWidth="1.4" />
      <circle cx="80" cy="124" r="1.6" fill={GOLD_DK} />
      <circle cx="80" cy="133" r="1.6" fill={GOLD_DK} />
      <path d="M70 140 L80 110 L72 108 Q64 122 65 136Z" fill="#2a313a" />
      <path d="M90 140 L80 110 L88 108 Q96 122 95 136Z" fill="#2a313a" />
      <g transform="translate(94 118)">
        <circle r="5.2" fill="#d6455a" />
        <path d="M-2.4 -.6 q2.6 -3 4.8 0 q-2 3.4 -4.8 0z" fill="#a52b40" />
        <path d="M0 5 q-1 4 -4 5" stroke="#3d8a4a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
      <g>
        <path d="M80 102 L67 95 Q63 102 67 109Z" fill="#0f1317" />
        <path d="M80 102 L93 95 Q97 102 93 109Z" fill="#0f1317" />
        <rect x="76.5" y="97.5" width="7" height="9" rx="2.4" fill="#222931" />
      </g>
    </g>
  );
}

/** Head pieces: sunglasses, a red shemagh with a black agal, or a gold crown. */
function Hat({ kind, uid }: { kind: FalconHat; uid: string }) {
  if (kind === "shades") {
    return (
      <g>
        <path d="M57 50 Q57 46 61 46 H75 Q79 46 79 50 Q79 62 68 62 Q57 62 57 50Z" fill="#12161c" stroke={GOLD} strokeWidth="1.4" />
        <path d="M81 50 Q81 46 85 46 H99 Q103 46 103 50 Q103 62 92 62 Q81 62 81 50Z" fill="#12161c" stroke={GOLD} strokeWidth="1.4" />
        <path d="M79 50 Q80 48 81 50" stroke={GOLD} strokeWidth="1.6" fill="none" />
        <path d="M57 49 L52 47 M103 49 L108 47" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M61 50 l6 -2.5 M85 50 l6 -2.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
      </g>
    );
  }
  if (kind === "crown") {
    return (
      <g>
        <path d="M61 34 L62 15 L71 25 L80 10 L89 25 L98 15 L99 34Z" fill={GOLD} stroke={GOLD_DK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M61 34 H99" stroke={GOLD_DK} strokeWidth="2.4" />
        <circle cx="80" cy="26" r="2.6" fill="#e8576a" />
        <circle cx="69" cy="29" r="1.8" fill="#4aa3df" />
        <circle cx="91" cy="29" r="1.8" fill="#4aa3df" />
        <circle cx="62" cy="15" r="1.8" fill="#fff6d8" />
        <circle cx="80" cy="10" r="2" fill="#fff6d8" />
        <circle cx="98" cy="15" r="1.8" fill="#fff6d8" />
      </g>
    );
  }
  // Shemagh: cloth over the head and down both sides, held by a double black agal.
  return (
    <g>
      <path d="M48 66 Q44 20 80 19 Q116 20 112 66 Q106 46 80 41 Q54 46 48 66Z" fill={`url(#${uid}s)`} stroke="#b8a98c" strokeWidth="0.8" />
      <path d="M49 60 Q40 86 45 112 L58 106 Q51 84 55 64Z" fill={`url(#${uid}s)`} stroke="#b8a98c" strokeWidth="0.8" />
      <path d="M111 60 Q120 86 115 112 L102 106 Q109 84 105 64Z" fill={`url(#${uid}s)`} stroke="#b8a98c" strokeWidth="0.8" />
      <path d="M50 36 Q80 46 110 36" fill="none" stroke="#14171c" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M51 30 Q80 40 109 30" fill="none" stroke="#14171c" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M52 30 Q80 22 108 30 M51 36 Q80 28 109 36" fill="none" stroke="#14171c" strokeWidth="2.4" opacity="0.55" />
    </g>
  );
}
