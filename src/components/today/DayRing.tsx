/** A ring that fills as the day gets closed. The number in the middle is how many are done. */
export function DayRing({ done, total, label, onDark = false }: { done: number; total: number; label: string; onDark?: boolean }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = total ? Math.min(1, done / total) : 0;
  const track = onDark ? "rgb(255 255 255 / 0.28)" : "var(--sunken)";
  const full = total > 0 && frac === 1;
  const ink = full ? "var(--gold)" : onDark ? "#f4faf7" : "var(--accent)";
  return (
    <div className={`relative grid size-[4.75rem] shrink-0 place-items-center${onDark ? " ring-on-dark" : ""}`} role="img" aria-label={label}>
      <svg viewBox="0 0 68 68" className="size-full -rotate-90" aria-hidden>
        <circle cx="34" cy="34" r={r} fill="none" stroke={track} strokeWidth="6" />
        <circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          stroke={ink}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          className={`water-ring${frac === 1 ? " water-pulse" : ""}`}
        />
      </svg>
      {full && (
        <span className="ring-sparks" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <i key={i} style={{ ["--a" as string]: `${i * 60}deg` }} />
          ))}
        </span>
      )}
      <span className="figure absolute text-xl font-bold">
        {done}
        <span className={`text-xs font-semibold ${onDark ? "text-white/70" : "text-ink-3"}`}>/{total}</span>
      </span>
    </div>
  );
}
