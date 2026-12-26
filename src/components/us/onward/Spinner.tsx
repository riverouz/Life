"use client";
import { useEffect, useState } from "react";
import { onLive, sendLive } from "@/lib/duo/store";
import { vibrate } from "../../ui";
import { Over } from "../parts";
import type { Us } from "../useUs";

const PRESETS = {
  dinner: { en: ["Dolma", "Kebab", "Pizza", "Pasta", "Shawarma", "Soup"], ar: ["دولمة", "كباب", "بيتزا", "باستا", "شاورما", "شوربة"] },
  movie: { en: ["Comedy", "Sci-Fi", "Drama", "Classic", "Animated", "Thriller"], ar: ["كوميدي", "خيال", "دراما", "كلاسيك", "أنمي", "إثارة"] },
  date: { en: ["Coffee walk", "Board games", "Home cook", "Ice cream", "Park", "Movie night"], ar: ["قهوة ومشي", "ألعاب", "طبخ بالبيت", "آيس كريم", "حديقة", "سهرة فيلم"] },
} as const;

const COLORS = ["#ffc531", "#3f7bf6", "#ff8a6b", "#35b679", "#8c7ae6", "#f7a8b8"];

/** Deterministic synced haptic decision wheel over live channel. */
export function Spinner({ us, close }: { us: Us; close: () => void }) {
  const ar = us.lang === "ar";
  const [preset, setPreset] = useState<keyof typeof PRESETS>("dinner");
  const [custom, setCustom] = useState("");
  const [deg, setDeg] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const items = custom.trim() ? custom.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 8) : [...PRESETS[preset][us.lang]];

  const applySpin = (seed: number, list: string[]) => {
    if (!list.length) return;
    const idx = seed % list.length;
    const slice = 360 / list.length;
    setDeg((prev) => prev + 1080 + (360 - (idx * slice + slice / 2)));
    setPicked(null);
    setTimeout(() => { vibrate("done"); setPicked(list[idx]); }, 1200);
  };

  useEffect(() => onLive("spin", (p) => {
    if (typeof p.seed === "number" && Array.isArray(p.items)) applySpin(p.seed, p.items.map(String));
  }), []);

  const spin = () => {
    if (!items.length) return;
    const seed = Math.floor(Math.random() * 10000);
    vibrate("confirm");
    sendLive("spin", { seed, items });
    applySpin(seed, items);
  };

  return (
    <Over title={ar ? "العجلة" : "Decision Spinner"} tone="u-sun" onClose={close}>
      <div className="u-pad u-stack" style={{ alignItems: "center", gap: 14 }}>
        <div className="up-qchips">
          {(["dinner", "movie", "date"] as const).map((k) => (
            <button key={k} type="button" style={preset === k && !custom.trim() ? { background: "var(--u-ink)", color: "#fff" } : undefined} onClick={() => { setPreset(k); setCustom(""); setPicked(null); }}>
              {k === "dinner" ? (ar ? "عشا" : "Dinner") : k === "movie" ? (ar ? "فيلم" : "Movie") : (ar ? "طلعة" : "Date")}
            </button>
          ))}
        </div>
        <div style={{ position: "relative", width: 220, height: 220 }}>
          <div style={{ position: "absolute", top: -10, left: "50%", transform: "translateX(-50%)", fontSize: "1.5rem", zIndex: 2 }}>▼</div>
          <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", transform: `rotate(${deg}deg)`, transition: "transform 1.2s cubic-bezier(.2,.8,.2,1)" }}>
            {items.map((lbl, i) => {
              const a0 = (i / items.length) * Math.PI * 2 - Math.PI / 2;
              const a1 = ((i + 1) / items.length) * Math.PI * 2 - Math.PI / 2;
              const x0 = 100 + 95 * Math.cos(a0), y0 = 100 + 95 * Math.sin(a0);
              const x1 = 100 + 95 * Math.cos(a1), y1 = 100 + 95 * Math.sin(a1);
              const mid = (a0 + a1) / 2;
              return (
                <g key={i}>
                  <path d={`M100 100L${x0} ${y0}A95 95 0 0 1 ${x1} ${y1}Z`} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2} />
                  <text x={100 + 58 * Math.cos(mid)} y={100 + 58 * Math.sin(mid)} fontSize={10} fontWeight={800} fill="#1b2445" textAnchor="middle" dominantBaseline="middle">{lbl.slice(0, 10)}</text>
                </g>
              );
            })}
            <circle cx={100} cy={100} r={14} fill="#1b2445" />
          </svg>
        </div>
        {picked && <p className="u-h u-pop">{picked}</p>}
        <input className="u-field" value={custom} dir="auto" placeholder={ar ? "أو اكتب خيارات مفصولة بفاصلة..." : "Or custom options separated by commas..."} onChange={(e) => setCustom(e.target.value)} />
        <button className="u-btn" onClick={spin}>{ar ? "لفها!" : "Spin!"}</button>
      </div>
    </Over>
  );
}
