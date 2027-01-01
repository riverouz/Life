"use client";
import { useEffect, useRef, useState } from "react";
import { onLive, post, sendLive } from "@/lib/duo/store";
import { nextSpinAngle } from "@/lib/duo/worldSync";
import { toast } from "@/lib/toast";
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
  const paired = us.s.phase === "paired";
  const [preset, setPreset] = useState<keyof typeof PRESETS>("dinner");
  const [custom, setCustom] = useState("");
  const [deg, setDeg] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [sending, setSending] = useState(false);
  const endRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tickRefs = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    clearTimeout(endRef.current);
    for (const id of tickRefs.current) clearTimeout(id);
    tickRefs.current = [];
    setSpinning(false);
  };
  useEffect(() => clearTimers, []);

  const items = custom.trim() ? custom.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 8) : [...PRESETS[preset][us.lang]];

  const applySpin = (seed: number, list: string[]) => {
    if (!list.length) return;
    clearTimers();
    const idx = ((seed % list.length) + list.length) % list.length;
    setSpinning(true);
    setDeg((prev) => nextSpinAngle(prev, idx, list.length, 4));
    setPicked(null);
    for (const ms of [180, 360, 560, 780, 1020]) {
      tickRefs.current.push(setTimeout(() => vibrate("tick"), ms));
    }
    endRef.current = setTimeout(() => {
      vibrate("done");
      setSpinning(false);
      setPicked(list[idx]);
    }, 1250);
  };

  useEffect(() => onLive("spin", (p) => {
    if (typeof p.seed === "number" && Array.isArray(p.items)) applySpin(p.seed, p.items.map(String));
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const spin = () => {
    if (spinning || items.length < 2) return;
    const seed = Math.floor(Math.random() * 10000);
    vibrate("confirm");
    sendLive("spin", { seed, items });
    applySpin(seed, items);
  };

  const sendPickedToChat = async () => {
    if (!picked || sending) return;
    setSending(true);
    try {
      await post({ kind: "text", body: `🎡 ${picked}` });
      vibrate("confirm");
      toast("💌", ar ? "انرسلت للشات" : "Sent to chat");
    } catch {
      toast("⚠️", ar ? "تعذر الإرسال" : "Could not send");
    } finally {
      setSending(false);
    }
  };

  return (
    <Over title={ar ? "العجلة" : "Decision Spinner"} tone="u-sun" onClose={close}>
      <div className="u-pad u-stack" style={{ alignItems: "center", gap: 14 }}>
        <div className="up-qchips">
          {(["dinner", "movie", "date"] as const).map((k) => {
            const on = preset === k && !custom.trim();
            return (
              <button key={k} type="button" data-paper aria-pressed={on} style={on ? { background: "var(--u-ink)", color: "#fff" } : undefined} onClick={() => { vibrate("tick"); setPreset(k); setCustom(""); setPicked(null); }}>
                {k === "dinner" ? (ar ? "عشا" : "Dinner") : k === "movie" ? (ar ? "فيلم" : "Movie") : (ar ? "طلعة" : "Date")}
              </button>
            );
          })}
        </div>
        <div className="st-wheel-wrap st-paper" data-paper>
          <svg className="st-wheel-ptr" viewBox="0 0 28 24" width={28} height={24} aria-hidden>
            <path d="M4 2h20l-10 18Z" fill="#e85342" stroke="#1b2445" strokeWidth={2.6} strokeLinejoin="round" />
          </svg>
          <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", transform: `rotate(${deg}deg)`, transition: "transform 1.25s cubic-bezier(.18,.82,.2,1)" }}>
            {items.length === 1 ? (
              <g>
                <circle cx={100} cy={100} r={95} fill={COLORS[0]} stroke="#1b2445" strokeWidth={2} />
                <text x={100} y={100} fontSize={12} fontWeight={800} fill="#1b2445" textAnchor="middle" dominantBaseline="middle">{items[0].slice(0, 14)}</text>
              </g>
            ) : items.map((lbl, i) => {
              const a0 = (i / items.length) * Math.PI * 2 - Math.PI / 2;
              const a1 = ((i + 1) / items.length) * Math.PI * 2 - Math.PI / 2;
              const x0 = 100 + 95 * Math.cos(a0), y0 = 100 + 95 * Math.sin(a0);
              const x1 = 100 + 95 * Math.cos(a1), y1 = 100 + 95 * Math.sin(a1);
              const mid = (a0 + a1) / 2;
              const large = a1 - a0 > Math.PI ? 1 : 0;
              return (
                <g key={i}>
                  <path d={`M100 100L${x0} ${y0}A95 95 0 ${large} 1 ${x1} ${y1}Z`} fill={COLORS[i % COLORS.length]} stroke="#1b2445" strokeWidth={2} />
                  <text x={100 + 58 * Math.cos(mid)} y={100 + 58 * Math.sin(mid)} fontSize={10} fontWeight={800} fill="#1b2445" textAnchor="middle" dominantBaseline="middle">{lbl.slice(0, 10)}</text>
                </g>
              );
            })}
            <circle cx={100} cy={100} r={14} fill="#1b2445" stroke="#fff" strokeWidth={3} />
          </svg>
        </div>
        {picked && (
          <div className="st-paper u-pop" data-paper style={{ display: "flex", alignItems: "center", gap: 10, padding: "0.7rem 1.1rem" }}>
            <p className="u-h">{picked}</p>
            {paired && (
              <button
                type="button"
                data-paper
                className="st-chip-btn"
                disabled={sending}
                onClick={() => void sendPickedToChat()}
              >
                {sending ? (ar ? "جاري الإرسال..." : "Sending...") : (ar ? "للشات" : "Send to chat")}
              </button>
            )}
          </div>
        )}
        <input
          className="u-field"
          value={custom}
          dir="auto"
          placeholder={ar ? "أو اكتب خيارات مفصولة بفاصلة..." : "Or custom options separated by commas..."}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && custom.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setCustom("");
              return;
            }
            if (e.key === "Enter" && !spinning && items.length >= 2) {
              e.preventDefault();
              spin();
            }
          }}
        />
        <button type="button" data-paper className="u-btn" disabled={spinning || items.length < 2} onClick={spin}>{ar ? "لفها!" : "Spin!"}</button>
      </div>
    </Over>
  );
}
