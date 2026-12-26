"use client";
import { useState } from "react";
import { playSnap, SNAP_ROUNDS } from "@/lib/duo/games/snap";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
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

  if (over) {
    return (
      <div className="u-stack" style={{ width: "100%", gap: 10 }}>
        {st.rounds.map((r, i) => (
          <div key={i} className="v-box">
            <b>{r.prompt[lang]}</b>
            <p className="u-quiet">{ar ? "أنت" : "You"}: {r.entries[mySide]?.emoji} {r.entries[mySide]?.note}</p>
            <p className="u-quiet">{name}: {r.entries[foe]?.emoji} {r.entries[foe]?.note}</p>
          </div>
        ))}
      </div>
    );
  }

  const r = st.rounds[st.current];
  const sent = r.entries[mySide] !== null;

  return (
    <div className="u-stack" style={{ width: "100%", gap: 12, alignItems: "center" }}>
      <p className="u-quiet" style={{ fontWeight: 700 }}>{ar ? `التحدي ${st.current + 1} / ${SNAP_ROUNDS}` : `Prompt ${st.current + 1} / ${SNAP_ROUNDS}`}</p>
      <div className="u-chip u-sun" style={{ fontSize: "1.15rem", padding: "10px 18px" }}>{r.prompt[lang]}</div>
      {sent ? (
        <p className="u-quiet">{ar ? "انرسلت إجابتك — ننتظر الطرف الثاني" : "Sent! Waiting for partner to reveal together."}</p>
      ) : (
        <form className="u-stack" style={{ width: "100%" }} onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; vibrate("done"); play({ note: note.trim(), emoji }); setNote(""); }}>
          <div className="up-qchips" style={{ justifyContent: "center" }}>
            {EMOJIS.map((em) => <button key={em} type="button" style={emoji === em ? { background: "var(--u-ink)", color: "#fff" } : undefined} onClick={() => setEmoji(em)}>{em}</button>)}
          </div>
          <input className="u-field" maxLength={120} dir="auto" value={note} placeholder={ar ? "اوصف شنو شفت..." : "Describe your snap..."} onChange={(e) => setNote(e.target.value)} />
          <button className="u-btn" disabled={!note.trim()}>{ar ? "إرسال" : "Lock in"}</button>
        </form>
      )}
    </div>
  );
}
