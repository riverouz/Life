"use client";

import { useId } from "react";

export type FalconMood = "idle" | "happy" | "cheer" | "sleepy" | "proud" | "worried" | "focus";
export type FalconOutfit = "none" | "groom";
export type FalconHat = "none" | "shades" | "shemagh" | "crown";

// A ginger tabby: warm orange coat with darker stripes, cream muzzle and belly, pink nose.
// (The component keeps its old name so every screen and animation hook stays the same.)
const FUR = "#f2ad5e";
const FUR_DK = "#d98a3d";
const FUR_LT = "#f8c88b";
const CREAM = "#fff3e2";
const PINK = "#f29a9a";
const LINE = "#2b2f3a";
const GOLD = "#f0bb3c";
const GOLD_DK = "#b98818";

/**
 * Life's cat, Bisbis. Flat shapes with a little shading. Moods change the eyes, mouth,
 * paws and extras; the groom outfit adds a tuxedo front, bow tie and a rose.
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
  const happy = mood === "happy" || mood === "cheer" || mood === "proud";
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
          <stop offset="0" stopColor={FUR_LT} />
          <stop offset="1" stopColor={FUR} />
        </linearGradient>
        {hat === "shemagh" && (
          <pattern id={`${uid}s`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#fbf7ef" />
            <path d="M0 3 H6 M3 0 V6" stroke="#c8323a" strokeWidth="1.4" />
          </pattern>
        )}
      </defs>

      <ellipse cx="80" cy="152" rx="34" ry="4.5" fill="#000" opacity="0.14" />

      <g className="falcon-bob">
        {/* tail, curled up beside him */}
        <g className="falcon-tail" style={{ transformOrigin: "106px 140px" }}>
          <path d="M104 140 Q138 142 136 108 Q135 94 126 92" fill="none" stroke={FUR} strokeWidth="11" strokeLinecap="round" />
          <path d="M131 103 Q134 96 128 93" fill="none" stroke={FUR_DK} strokeWidth="11" strokeLinecap="round" />
          <path d="M118 141 l3 -7 M129 130 l6 -4" stroke={FUR_DK} strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* body, sitting */}
        <ellipse cx="80" cy="116" rx="32" ry="34" fill={`url(#${uid}b)`} />
        <ellipse cx="80" cy="122" rx="18" ry="25" fill={CREAM} />
        <g stroke={FUR_DK} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8">
          <path d="M51 108 q6 2 10 -2 M50 121 q6 2 10 -2" />
          <path d="M109 108 q-6 2 -10 -2 M110 121 q-6 2 -10 -2" />
        </g>

        {outfit === "groom" && <Tux />}

        {/* front paws: resting, or both raised for a cheer */}
        {up ? (
          <>
            <g className="falcon-wing-flap" style={{ transformOrigin: "58px 104px" }}>
              <path d="M58 104 Q44 88 40 70" stroke={FUR} strokeWidth="12" strokeLinecap="round" fill="none" />
              <circle cx="40" cy="68" r="7.5" fill={CREAM} />
            </g>
            <g className="falcon-wing-flap falcon-wing-r" style={{ transformOrigin: "102px 104px" }}>
              <path d="M102 104 Q116 88 120 70" stroke={FUR} strokeWidth="12" strokeLinecap="round" fill="none" />
              <circle cx="120" cy="68" r="7.5" fill={CREAM} />
            </g>
          </>
        ) : (
          <g fill={CREAM} stroke={FUR_LT} strokeWidth="1.4">
            <ellipse cx="68" cy="146" rx="10" ry="6" />
            <ellipse cx="92" cy="146" rx="10" ry="6" />
            <path d="M64 146 v3 M68 146 v3.4 M72 146 v3 M88 146 v3 M92 146 v3.4 M96 146 v3" stroke={FUR_DK} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
          </g>
        )}

        {/* head */}
        <g className="falcon-head">
          <path d="M49 52 L51 16 L75 36Z" fill={FUR} stroke={FUR_DK} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M111 52 L109 16 L85 36Z" fill={FUR} stroke={FUR_DK} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M54 44 L55 25 L68 37Z" fill={PINK} opacity="0.85" />
          <path d="M106 44 L105 25 L92 37Z" fill={PINK} opacity="0.85" />
          <ellipse cx="80" cy="60" rx="34" ry="29" fill={`url(#${uid}b)`} />
          <path d="M80 32 v8 M71 34 l2.4 7 M89 34 l-2.4 7" stroke={FUR_DK} strokeWidth="3" strokeLinecap="round" />
          <path d="M47 62 l8 1.5 M48 69 l7 -0.5 M113 62 l-8 1.5 M112 69 l-7 -0.5" stroke={FUR_DK} strokeWidth="2.4" strokeLinecap="round" />
          {/* muzzle */}
          <ellipse cx="73" cy="73" rx="9.5" ry="7.5" fill={CREAM} />
          <ellipse cx="87" cy="73" rx="9.5" ry="7.5" fill={CREAM} />
          {happy && (
            <>
              <ellipse cx="57" cy="72" rx="5.5" ry="3.2" fill="#f08c7c" opacity="0.45" />
              <ellipse cx="103" cy="72" rx="5.5" ry="3.2" fill="#f08c7c" opacity="0.45" />
            </>
          )}
          <Eyes mood={mood} />
          <path d="M76 67 h8 l-4 4.6z" fill={PINK} stroke="#d97878" strokeWidth="0.9" strokeLinejoin="round" />
          {mood === "cheer" ? (
            <path d="M74.5 75 Q80 86 85.5 75 Q80 78 74.5 75Z" fill="#c4553f" stroke={LINE} strokeWidth="1.2" strokeLinejoin="round" />
          ) : (
            <path d="M80 71.6 v2.6 M80 74.2 q-3.6 3.6 -7.2 1 M80 74.2 q3.6 3.6 7.2 1" stroke={LINE} strokeWidth="1.7" fill="none" strokeLinecap="round" />
          )}
          <g stroke="#b9a58c" strokeWidth="1.2" strokeLinecap="round" opacity="0.8">
            <path d="M64 72 L45 68 M64 76 L45 77" />
            <path d="M96 72 L115 68 M96 76 L115 77" />
          </g>
          {hat !== "none" && <Hat kind={hat} uid={uid} />}
        </g>

        {mood === "worried" && <path d="M114 40 q5 8 0 12 q-5 -4 0 -12z" fill="#8fd0f2" stroke="#4a95c6" strokeWidth="1" />}
        {mood === "sleepy" && (
          <g className="falcon-zz" fill="none" stroke="#8b93c9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M114 30 h9 l-9 10 h9" />
            <path d="M129 14 h6 l-6 7 h6" opacity="0.7" />
          </g>
        )}
        {(mood === "cheer" || mood === "proud") && (
          <g className="falcon-spark" fill={GOLD}>
            <path d="M24 30 l2.4 6 l6 2.4 l-6 2.4 l-2.4 6 l-2.4 -6 l-6 -2.4 l6 -2.4z" />
            <path d="M140 22 l1.8 4.5 l4.5 1.8 l-4.5 1.8 l-1.8 4.5 l-1.8 -4.5 l-4.5 -1.8 l4.5 -1.8z" />
            <circle cx="146" cy="58" r="2.4" />
            <circle cx="14" cy="64" r="2" />
          </g>
        )}
      </g>
    </svg>
  );
}

function Eyes({ mood }: { mood: FalconMood }) {
  if (mood === "happy" || mood === "proud") {
    return (
      <g stroke={LINE} strokeWidth="3.2" fill="none" strokeLinecap="round">
        <path d="M61 59 q7 -8 14 0" />
        <path d="M85 59 q7 -8 14 0" />
      </g>
    );
  }
  if (mood === "sleepy") {
    return (
      <g stroke={LINE} strokeWidth="3" fill="none" strokeLinecap="round">
        <path d="M61 58 q7 5 14 0" />
        <path d="M85 58 q7 5 14 0" />
      </g>
    );
  }
  const worried = mood === "worried";
  const focus = mood === "focus";
  const r = mood === "cheer" ? 6.8 : 6.2;
  return (
    <g>
      <g className="falcon-eyes">
        {[68, 92].map((cx, i) => (
          <g key={cx}>
            <ellipse cx={cx} cy="57" rx={r + 2} ry={focus ? r : r + 2.6} fill="#b8d66f" />
            <ellipse cx={cx + (worried ? (i ? -1 : 1) : 0)} cy={worried ? 58.2 : 57.4} rx={focus ? 2.4 : r - 1.2} ry={focus ? r - 0.6 : r + 1} fill={LINE} />
            <circle cx={cx + 2.2} cy="54.2" r="2.2" fill="#fff" />
            <circle cx={cx - 1.6} cy="60" r="1" fill="#fff" opacity="0.85" />
          </g>
        ))}
      </g>
      {(worried || focus) && (
        <g stroke={FUR_DK} strokeWidth="2.8" strokeLinecap="round" fill="none">
          {worried ? (
            <>
              <path d="M60 45 l14 -3" />
              <path d="M100 45 l-14 -3" />
            </>
          ) : (
            <>
              <path d="M60 43 l14 5" />
              <path d="M100 43 l-14 5" />
            </>
          )}
        </g>
      )}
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
