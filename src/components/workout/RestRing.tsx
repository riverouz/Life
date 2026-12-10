const R = 9;
const C = 2 * Math.PI * R;

/** A ring that fills as the rest runs out, then sits full for a beat. */
export function RestRing({ progress }: { progress: number }) {
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0 -rotate-90" aria-hidden>
      <circle cx="12" cy="12" r={R} fill="none" stroke="currentColor" strokeOpacity={0.28} strokeWidth="2.5" />
      <circle
        cx="12"
        cy="12"
        r={R}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={C}
        strokeDashoffset={C * (1 - clamped)}
        className="water-ring"
      />
    </svg>
  );
}
