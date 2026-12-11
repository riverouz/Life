"use client";

import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { FLIGHT_H, FLIGHT_W, flightPath, flightPoint, flightProgress } from "@/lib/flight";
import { milestoneMarks } from "@/lib/journey";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Card, CardTitle } from "../ui";

/** The whole journey as one flight: where Saqr set off, where he is now, and the wedding ahead. */
export function FlightPath({ start, wedding, today }: { start: Day; wedding: Day; today: Day }) {
  const { t, dir } = useI18n();
  const span = daysBetween(start, wedding);
  if (span <= 0) return null;
  const since = daysBetween(start, today);
  const p = flightProgress(since, span);
  const rtl = dir === "rtl";
  const mx = (x: number) => (rtl ? FLIGHT_W - x : x);
  const at = (q: number) => {
    const pt = flightPoint(q);
    return { x: mx(pt.x), y: pt.y };
  };
  const mirror = rtl ? `translate(${FLIGHT_W} 0) scale(-1 1)` : undefined;
  const here = at(p);
  const end = at(1);
  const begin = at(0);
  const marks = milestoneMarks(start, wedding);
  const day = Math.min(span, Math.max(1, since + 1));
  return (
    <Card className="flight-card overflow-hidden">
      <CardTitle icon="🦅" sub={t("flight.sub", { d: day, total: span, pct: Math.round(p * 100) })}>
        {t("flight.title")}
      </CardTitle>
      <div className="relative" dir="ltr">
        <svg viewBox={`0 0 ${FLIGHT_W} ${FLIGHT_H}`} className="block w-full" role="img" aria-label={t("flight.sub", { d: day, total: span, pct: Math.round(p * 100) })}>
          <defs>
            <linearGradient id="flight-trail" x1="0" x2="1">
              <stop offset="0" stopColor="var(--gold)" stopOpacity="0.35" />
              <stop offset="1" stopColor="var(--gold)" />
            </linearGradient>
            <filter id="flight-glow" x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          <g transform={mirror}>
            <path d={flightPath(p, 1)} fill="none" stroke="var(--ink-3)" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
            {p > 0 && (
              <>
                <path d={flightPath(0, p)} fill="none" stroke="var(--gold)" strokeWidth="6" strokeOpacity="0.35" filter="url(#flight-glow)" />
                <path d={flightPath(0, p)} fill="none" stroke="url(#flight-trail)" strokeWidth="3" strokeLinecap="round" />
              </>
            )}
          </g>
          {marks.map(({ m, pct }) => {
            const s = at(pct / 100);
            const past = pct / 100 <= p;
            return (
              <g key={m} className={past ? "flight-star-on" : undefined}>
                <path
                  d={star(s.x, s.y, 7, 3)}
                  fill={past ? "var(--gold)" : "var(--card)"}
                  stroke="var(--gold)"
                  strokeOpacity={past ? 1 : 0.6}
                  strokeWidth="1.5"
                />
                <text x={s.x} y={s.y + 20} textAnchor="middle" className="flight-label">
                  {m}
                </text>
              </g>
            );
          })}
          <circle cx={begin.x} cy={begin.y} r="4.5" fill="var(--gold)" />
          <text x={begin.x} y={begin.y + 20} textAnchor={rtl ? "end" : "start"} className="flight-label">
            {formatDay(start, { day: "numeric", month: "short" })}
          </text>
          <circle cx={end.x} cy={end.y} r="15" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.5" className="flight-goal" />
          <text x={end.x} y={end.y + 5.5} textAnchor="middle" fontSize="15">
            💍
          </text>
          <text x={end.x} y={end.y - 21} textAnchor="middle" className="flight-label">
            {formatDay(wedding, { day: "numeric", month: "short" })}
          </text>
        </svg>
        {p < 1 && (
          <div
            className="flight-bird pointer-events-none absolute"
            style={{ left: `${(here.x / FLIGHT_W) * 100}%`, top: `${(here.y / FLIGHT_H) * 100}%`, transform: `translate(-50%, -78%)${rtl ? " scaleX(-1)" : ""}` }}
          >
            <Falcon mood="happy" size={48} />
          </div>
        )}
      </div>
    </Card>
  );
}

/** A five-point star centred on (cx, cy). */
function star(cx: number, cy: number, r: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? inner : r;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}
