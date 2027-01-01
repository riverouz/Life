"use client";
import { useState } from "react";
import { playSnap, SNAP_ROUNDS } from "@/lib/duo/games/snap";
import { post } from "@/lib/duo/store";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

const EMOJIS = ["☀️", "☕", "🌿", "✨", "🍪", "🛋️", "🌤️", "💛"];

export function SnapBoard({ us, setup, moves, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang, name } = us;
  const ar = lang === "ar";
  const st = playSnap(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const foe: Side = mySide === 0 ? 1 : 0;
  const [note, setNote] = useState("");
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);

  if (over) {
    return (
      <div className="u-stack" style={{ width: "100%", gap: 10 }}>
        {st.rounds.map((r, i) => (
          <div key={i} className="st-paper" data-paper style={{ padding: "0.85rem 1rem", display: "grid", gap: 4 }}>
            <b style={{ fontSize: "0.96rem" }}>{r.prompt[lang]}</b>
            <p className="u-quiet">{ar ? "أنت" : "You"}: {r.entries[mySide]?.emoji} <span dir="auto">{r.entries[mySide]?.note}</span></p>
            <p className="u-quiet">{name}: {r.entries[foe]?.emoji} <span dir="auto">{r.entries[foe]?.note}</span></p>
          </div>
        ))}
        {s.phase === "paired" && (
          <button
            type="button"
            data-paper
            className="st-chip-btn"
            style={{ justifySelf: "center" }}
            disabled={shared || sharing}
            onClick={() => {
              if (shared || sharing) return;
              setSharing(true);
              vibrate("confirm");
              const summary = st.rounds
                .map((r) => `• ${r.prompt[lang]}: ${r.entries[mySide]?.emoji ?? ""} ${r.entries[mySide]?.note ?? ""} / ${r.entries[foe]?.emoji ?? ""} ${r.entries[foe]?.note ?? ""}`)
                .join("\n");
              void post({ kind: "text", body: `📸 ${summary}` })
                .then(() => { setShared(true); toast("💌", ar ? "انرسلت للشات" : "Sent to chat"); })
                .catch(() => toast("⚠️", us.w("err.offline")))
                .finally(() => setSharing(false));
            }}
          >
            {shared ? (ar ? "تم الإرسال ✓" : "Sent ✓") : (ar ? "أرسلها للشات" : "Send to chat")}
          </button>
        )}
      </div>
    );
  }

  const r = st.rounds[st.current];
  const sent = r.entries[mySide] !== null;

  return (
    <div className="u-stack" style={{ width: "100%", gap: 12, alignItems: "center" }}>
      <p className="u-quiet u-num" style={{ fontWeight: 700 }}>{ar ? `التحدي ${st.current + 1} / ${SNAP_ROUNDS}` : `Prompt ${st.current + 1} / ${SNAP_ROUNDS}`}</p>
      <div className="st-paper u-sun" data-paper style={{ fontSize: "1.12rem", fontWeight: 800, padding: "12px 20px", textAlign: "center", width: "100%" }}>{r.prompt[lang]}</div>
      {sent ? (
        <div className="st-paper" data-paper style={{ padding: "1rem 1.2rem", width: "100%", textAlign: "center" }}>
          <p className="u-quiet" style={{ fontWeight: 700 }}>{ar ? "انرسلت إجابتك — ننتظر الطرف الثاني" : "Sent! Waiting for partner to reveal together."}</p>
        </div>
      ) : (
        <form className="st-paper u-stack" data-paper style={{ width: "100%", padding: "1rem" }} onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; vibrate("done"); play({ note: note.trim(), emoji }); setNote(""); }}>
          <div className="up-qchips" style={{ justifyContent: "center" }}>
            {EMOJIS.map((em) => <button key={em} type="button" data-paper aria-pressed={emoji === em} style={emoji === em ? { background: "var(--u-ink)", color: "#fff" } : undefined} onClick={() => { vibrate("tick"); setEmoji(em); }}>{em}</button>)}
          </div>
          <input
            className="u-field"
            maxLength={120}
            dir="auto"
            value={note}
            placeholder={ar ? "اوصف شنو شفت..." : "Describe your snap..."}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && note) {
                e.preventDefault();
                e.stopPropagation();
                setNote("");
              }
            }}
          />
          <button type="submit" data-paper className="u-btn" disabled={!note.trim()}>{ar ? "إرسال" : "Lock in"}</button>
        </form>
      )}
    </div>
  );
}
