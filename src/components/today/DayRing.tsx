/** A ring that fills as the day gets closed. The number in the middle is how many are done. */
export function DayRing({ done, total, label }: { done: number; total: number; label: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = total ? Math.min(1, done / total) : 0;
  return (
    <div className="relative grid size-[4.75rem] shrink-0 place-items-center" role="img" aria-label={label}>
      <svg viewBox="0 0 68 68" className="size-full -rotate-90" aria-hidden>
        <circle cx="34" cy="34" r={r} fill="none" stroke="var(--sunken)" strokeWidth="6" />
        <circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          className={`water-ring${frac === 1 ? " water-pulse" : ""}`}
        />
      </svg>
      <span className="figure absolute text-xl font-bold">
        {done}
        <span className="text-xs font-semibold text-ink-3">/{total}</span>
      </span>
    </div>
  );
}
