import type { Role } from "@/lib/duo/types";
import { Cloche } from "../Bean";

/** Five layers, as flat as everything else here. From the bottom up. */
export const CREAM = ["#ff8a6b", "#fff3dc", "#ffc531", "#ffd1c2", "#3f7bf6"] as const;
export const ICING = ["#ffd1c2", "#ffb8a3", "#fff3dc", "#ff8a6b", "#a9c4ff"] as const;
export function CakeArt({ size = 48 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      <rect x={3} y={41} width={42} height={4} rx={2} fill="#7d8aa8" />
      <rect x={7} y={29} width={34} height={13} rx={4} fill="#ff8a6b" /><path d="M7 33v-1a3.500 3.500 0 0 1 3.500-3h27a3.500 3.500 0 0 1 3.500 3v1q-3 4-5.700 0-2.800 4-5.700 0-2.800 4-5.600 0-2.900 4-5.700 0-2.800 4-5.700 0-2.700 4-5.600 0Z" fill="#ffd1c2" />
      <rect x={13} y={18} width={22} height={12} rx={4} fill="#ffc531" /><path d="M13 22v-1a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v1q-2.700 4-5.500 0-2.700 4-5.500 0-2.800 4-5.500 0-2.800 4-5.500 0Z" fill="#fff3dc" />
      <path d="M24 17c-5-3.700-6.800-6-6.800-8.600A3.600 3.600 0 0 1 24 6.800a3.600 3.600 0 0 1 6.800 1.600c0 2.600-1.800 4.900-6.800 8.600Z" fill="#ff5d4d" />
    </svg>
  );
}
export const LidArt = ({ role, size }: { role: Role; size: number }) => <Cloche role={role} size={size} />;
/** An empty plate with what's left on it. */
export function CrumbArt({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 96 56" width={size} aria-hidden>
      <ellipse cx={48} cy={38} rx={44} ry={14} fill="#c9d3e6" /><ellipse cx={48} cy={34} rx={44} ry={14} fill="#eef2f8" /><ellipse cx={48} cy={34} rx={29} ry={8.500} fill="#dbe3f0" />
      {[[34, 33, 3.4], [45, 36, 2.4], [55, 32, 3], [63, 35.500, 2.200], [49, 30, 1.900], [40, 29, 1.600]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#c98b4b" />)}
    </svg>
  );
}
