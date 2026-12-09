"use client";

import { useState } from "react";
import { dateLabel, formatKg, paceText, weightLine } from "../lib/rules";
import type { LifeState, WeightPoint } from "../lib/types";

export function BodyView({
  state,
  pending,
  onWeight,
}: {
  state: LifeState;
  pending: boolean;
  onWeight: (kg: string, weighDay: string) => void;
}) {
  const [kg, setKg] = useState("");
  const [weighDay, setWeighDay] = useState(state.day);
  const start =
    state.profile.startWeightKg != null && state.profile.startWeightOn
      ? { day: state.profile.startWeightOn, kg: state.profile.startWeightKg }
      : null;
  const line = weightLine(state.latestWeight, start);
  const pace = paceText(state.pace, state.atGoal, state.goalSet);

  return (
    <section className="panel">
      <h2>Body</h2>
      <p className="quiet">{line}</p>
      {pace ? <p className="quiet">{pace}</p> : null}
      {state.profile.heightCm != null ? <p className="quiet">{formatKg(state.profile.heightCm)} cm tall.</p> : null}
      {state.profile.deskHours != null ? (
        <p className="quiet">About {formatKg(state.profile.deskHours)} hours at a desk.</p>
      ) : null}
      <p className="fine">Same scale, similar time of day. Weigh when you feel like it.</p>

      {state.chart.length > 0 ? <WeightChart points={state.chart} label={line} /> : null}

      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          onWeight(kg, weighDay);
          setKg("");
        }}
      >
        <label className="field">
          <span>Kilograms</span>
          <input
            inputMode="decimal"
            required
            value={kg}
            disabled={pending}
            onChange={(event) => setKg(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Day</span>
          <input
            type="date"
            required
            max={state.day}
            value={weighDay}
            disabled={pending}
            onChange={(event) => setWeighDay(event.target.value)}
          />
        </label>
        <button type="submit" className="btn" disabled={pending || kg.trim() === ""}>
          Save weigh-in
        </button>
      </form>

      {state.weights.length > 0 ? (
        <ul className="log-list">
          {[...state.weights].reverse().map((point) => (
            <li key={point.day}>
              <span>{dateLabel(point.day)}</span>
              <strong>{formatKg(point.kg)} kg</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="fine">No weigh-in saved yet. The starting point still sits on the chart.</p>
      )}
    </section>
  );
}

function WeightChart({ points, label }: { points: WeightPoint[]; label: string }) {
  const width = 320;
  const height = 188;
  const pad = { left: 46, right: 14, top: 14, bottom: 28 };
  const min = Math.min(...points.map((point) => point.kg));
  const max = Math.max(...points.map((point) => point.kg));
  const spread = Math.max(0.4, max - min);
  const yMin = min - spread * 0.45;
  const yMax = max + spread * 0.45;
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const times = points.map((point) => Date.parse(`${point.day}T00:00:00Z`));
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);
  const xOf = (index: number) => {
    const time = times[index] ?? tMin;
    if (tMax === tMin) return pad.left + innerW / 2;
    return pad.left + ((time - tMin) / (tMax - tMin)) * innerW;
  };
  const yOf = (kg: number) => pad.top + ((yMax - kg) / (yMax - yMin)) * innerH;
  const line =
    points.length > 1
      ? points
          .map((point, index) => `${index === 0 ? "M" : "L"} ${xOf(index).toFixed(1)} ${yOf(point.kg).toFixed(1)}`)
          .join(" ")
      : "";

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <title>Weight in kilograms</title>
        <text x={pad.left - 8} y={yOf(max) + 4} textAnchor="end">
          {formatKg(max)}
        </text>
        {min !== max ? (
          <text x={pad.left - 8} y={yOf(min) + 4} textAnchor="end">
            {formatKg(min)}
          </text>
        ) : null}
        <text x={xOf(0)} y={height - 8} textAnchor="middle">
          {points[0]?.day.slice(5)}
        </text>
        {points.length > 1 ? (
          <text x={xOf(points.length - 1)} y={height - 8} textAnchor="middle">
            {points[points.length - 1]?.day.slice(5)}
          </text>
        ) : null}
        {line ? <path d={line} fill="none" stroke="#1e5c40" strokeWidth="2.5" /> : null}
        {points.map((point, index) => (
          <circle
            key={`${point.day}-${point.source}`}
            cx={xOf(index)}
            cy={yOf(point.kg)}
            r={point.source === "log" ? 4.5 : 5}
            fill={point.source === "log" ? "#1e5c40" : "#fffdf9"}
            stroke="#1e5c40"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div className="legend-row">
        <span className="legend">
          <i className="swatch start" /> Starting point
        </span>
        <span className="legend">
          <i className="swatch log" /> Weigh-in
        </span>
      </div>
      <p className="fine">
        {points.length > 1
          ? "Kilograms on the side, dates along the bottom. The line joins the starting point to each weigh-in."
          : "Kilograms on the side. Another weigh-in draws the line."}
      </p>
    </div>
  );
}
