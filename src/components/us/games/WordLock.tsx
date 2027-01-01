"use client";
import { useState } from "react";
import { playWordLock, scoreGuess, WORDLOCK_TRIES } from "@/lib/duo/games/wordlock";
import { post } from "@/lib/duo/store";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

const BG = { hit: "#35b679", near: "#ffc531", miss: "#8c93a8" } as const;
const RANK = { miss: 1, near: 2, hit: 3 } as const;

export function formatWordLockGrid(target: string, guesses: readonly string[]): string {
  return guesses
    .map((g) => scoreGuess(target, g).map((m) => (m === "hit" ? "🟩" : m === "near" ? "🟨" : "⬜")).join(""))
    .join("\n");
}

export function WordLockBoard({ us, setup, moves, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang } = us;
  const ar = lang === "ar";
  const st = playWordLock(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const foe: Side = mySide === 0 ? 1 : 0;
  const [val, setVal] = useState("");
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const myDone = st.solvedAt[mySide] !== null || st.guesses[mySide].length >= WORDLOCK_TRIES;
  const cleanDraft = val.trim();
  const isArDraft = /[\u0600-\u06FF]/.test(cleanDraft);
  const activeLang = moves.length === 0 ? (isArDraft ? "ar" : "en") : st.lang;
  const needLen = activeLang === "ar" ? 4 : 5;
  const cols = st.lang === "ar" ? 4 : 5;

  const letterStatus = new Map<string, "hit" | "near" | "miss">();
  for (const g of st.guesses[mySide]) {
    const marks = scoreGuess(st.target, g);
    [...g].forEach((ch, ci) => {
      const m = marks[ci];
      const prev = letterStatus.get(ch);
      if (!prev || RANK[m] > RANK[prev]) letterStatus.set(ch, m);
    });
  }

  return (
    <div className="u-stack" style={{ width: "100%", alignItems: "center", gap: 12 }}>
      {moves.length === 0 && (
        <p className="u-quiet">{ar ? "أول تخمين يحدد لغة الكلمة (انكليزي 5 حروف / عربي 4 حروف)" : "First guess locks language (5-letter EN / 4-letter AR)"}</p>
      )}
      <p className="u-quiet u-num" style={{ fontWeight: 700 }}>
        {ar ? `محاولاتك: ${st.guesses[mySide].length}/${WORDLOCK_TRIES} · الطرف الثاني: ${st.guesses[foe].length}/${WORDLOCK_TRIES}` : `You: ${st.guesses[mySide].length}/${WORDLOCK_TRIES} · Partner: ${st.guesses[foe].length}/${WORDLOCK_TRIES}`}
      </p>
      <div className="st-wl-grid" dir={st.lang === "ar" ? "rtl" : "ltr"}>
        {Array.from({ length: WORDLOCK_TRIES }, (_, ri) => {
          const g = st.guesses[mySide][ri];
          const isActiveRow = ri === st.guesses[mySide].length && !over && !myDone;
          const marks = g ? scoreGuess(st.target, g) : null;
          return (
            <div key={ri} style={{ display: "flex", gap: 6, justifyContent: "center" }}>
              {Array.from({ length: cols }, (__, ci) => {
                const ch = g ? [...g][ci] ?? "" : isActiveRow ? [...cleanDraft][ci] ?? "" : "";
                const mark = marks ? marks[ci] : null;
                return (
                  <span
                    key={ci}
                    className={`st-wl-cell ${mark ? "st-flip-pop" : ""}`}
                    data-filled={mark ? "1" : undefined}
                    style={mark ? { background: BG[mark], color: mark === "near" ? "#1b2445" : "#fff", borderColor: "transparent" } : undefined}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>

      {letterStatus.size > 0 && (
        <div className="st-wl-keys" dir={st.lang === "ar" ? "rtl" : "ltr"} aria-label={ar ? "الحروف المستخدمة" : "Tried letters"}>
          {[...letterStatus.entries()].map(([ch, m]) => (
            <span key={ch} style={{ background: BG[m], color: m === "near" ? "#1b2445" : "#fff" }}>{ch}</span>
          ))}
        </div>
      )}

      {!over && !myDone && (
        <form className="u-stack" style={{ width: "100%" }} onSubmit={(e) => {
          e.preventDefault();
          if ([...cleanDraft].length !== needLen) return;
          vibrate("tap");
          play(moves.length === 0 ? { word: cleanDraft, lang: activeLang } : { word: cleanDraft });
          setVal("");
        }}>
          <input
            className="u-field"
            value={val}
            dir="auto"
            maxLength={needLen}
            placeholder={moves.length === 0 ? (ar ? "كلمة 4 حروف أو 5 إنكليزي" : "5 letters (EN) or 4 (AR)") : (st.lang === "ar" ? "4 حروف" : "5 letters")}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && val) {
                e.preventDefault();
                e.stopPropagation();
                setVal("");
              }
            }}
          />
          <button type="submit" data-paper className="u-btn" disabled={[...cleanDraft].length !== needLen}>{ar ? "تخمين" : "Guess"}</button>
        </form>
      )}
      {over && (
        <div className="u-stack" style={{ alignItems: "center", gap: 8 }}>
          <p className="u-h2">{ar ? `الكلمة: ${st.target}` : `Word: ${st.target}`}</p>
          {s.phase === "paired" && (
            <button
              type="button"
              data-paper
              className="st-chip-btn"
              disabled={shared || sharing}
              onClick={() => {
                if (shared || sharing) return;
                setSharing(true);
                vibrate("confirm");
                const grid = formatWordLockGrid(st.target, st.guesses[mySide]);
                void post({ kind: "text", body: `🔐 ${st.guesses[mySide].length}/${WORDLOCK_TRIES}\n${grid}` })
                  .then(() => { setShared(true); toast("💌", ar ? "انرسلت للشات" : "Sent to chat"); })
                  .catch(() => toast("⚠️", us.w("err.offline")))
                  .finally(() => setSharing(false));
              }}
            >
              {shared ? (ar ? "تم الإرسال ✓" : "Sent ✓") : (ar ? "أرسل النتيجة للشات" : "Send grid to chat")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
