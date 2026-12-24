import { useId } from "react";

/** A glass that holds as much as was drunk: the water rises and falls, with a line for each quarter. A new glass lets a drop in. */
export function Glass({ full, width = 64, drop }: { full: number; width?: number; /** Counts up with every glass poured. */ drop?: number }) {
  const v = Math.max(0, Math.min(1, full)), id = useId();
  return (
    <svg viewBox="0 0 80 100" overflow="visible" width={width} aria-hidden className="l-glass">
      <clipPath id={id}><path d="M9 6h62l-7.500 81a5 5 0 0 1-5 4.500H21.500a5 5 0 0 1-5-4.500Z" /></clipPath>
      <path d="M6 6h68l-8 82a7 7 0 0 1-7 6H21a7 7 0 0 1-7-6Z" fill="var(--u-paper)" />
      <g clipPath={`url(#${id})`}>
        <g className="l-water" style={{ transform: `translateY(${92 - 76 * v}px)` }}>
          <path d="M-10 0H90V100H-10Z" fill="#6db8f2" />{v < 1 && <path d="M-10 0H90" stroke="#a9d6f8" strokeWidth={5} />}
        </g>
      </g>
      {[0.25, 0.5, 0.75].map((q) => <path key={q} d={`M${63 + (1 - q) * 3} ${92 - 76 * q}h-9`} stroke={v >= q ? "#fff" : "var(--u-sky)"} strokeWidth={4} strokeLinecap="round" />)}
      <path d="M6 6h68l-8 82a7 7 0 0 1-7 6H21a7 7 0 0 1-7-6Z" fill="none" stroke="var(--l-rim)" strokeWidth={5} strokeLinejoin="round" />
      {!!drop && <path key={drop} className="l-drop" d="M40-12q9 11 9 17a9 9 0 0 1-18 0q0-6 9-17Z" fill="#6db8f2" />}
    </svg>
  );
}

/** Tea in its own small glass on a saucer, full once there was one today. */
export function Tea({ on, size = 54 }: { on: boolean; size?: number }) {
  const cup = "M20 8h32q-9 17 1 30 6 10-5 16H24q-11-6-5-16Q29 25 20 8Z";
  return (
    <svg viewBox="0 0 72 72" width={size} aria-hidden>
      <path d={cup} fill="var(--u-paper)" />
      {on && <path d="M25 17h22q-5 12 3 23 5 8-4 11H26q-9-3-4-11 8-11 3-23Z" fill="#c8551f" />}
      <path d={cup} fill="none" stroke="var(--l-rim)" strokeWidth={4.500} strokeLinejoin="round" />
      <path d="M10 63h52" stroke="var(--l-rim)" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
}

/** Coffee in a small cup. */
export function Coffee({ on, size = 54 }: { on: boolean; size?: number }) {
  const cup = "M12 22h42l-4 25a9 9 0 0 1-9 8H25a9 9 0 0 1-9-8Z";
  return (
    <svg viewBox="0 0 72 72" width={size} aria-hidden>
      <path d="M53 28h5a8 8 0 0 1 0 16h-7" fill="none" stroke="var(--l-rim)" strokeWidth={5} />
      <path d={cup} fill="var(--u-paper)" />
      {on && <path d="M15.500 29h35l-3 17a6 6 0 0 1-6 5.500H24.500a6 6 0 0 1-6-5.500Z" fill="#7a4a2b" />}
      <path d={cup} fill="none" stroke="var(--l-rim)" strokeWidth={4.500} strokeLinejoin="round" />
      <path d="M10 64h46" stroke="var(--l-rim)" strokeWidth={6} strokeLinecap="round" />
      {on && <path d="M27 14q-4-4 0-9M39 14q-4-4 0-9" stroke="var(--l-rim)" strokeWidth={4} fill="none" strokeLinecap="round" />}
    </svg>
  );
}
