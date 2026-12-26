"use client";
import { useState } from "react";
import { playWordLock, scoreGuess, WORDLOCK_TRIES } from "@/lib/duo/games/wordlock";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

const BG = { hit: "#35b679", near: "#ffc531", miss: "#8c93a8" } as const;

export function WordLockBoard({ us, setup, moves, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang } = us;
  const ar = lang === "ar";
  const st = playWordLock(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const foe: Side = mySide === 0 ? 1 : 0;
  const [val, setVal] = useState("");
  const myDone = st.solvedAt[mySide] !== null || st.guesses[mySide].length >= WORDLOCK_TRIES;

  return (
    <div className="u-stack" style={{ width: "100%", alignItems: "center", gap: 12 }}>
      {moves.length === 0 && (
        <p className="u-quiet">{ar ? "أول تخمين يحدد لغة الكلمة (انكليزي 5 حروف / عربي 4 حروف)" : "First guess locks language (5-letter EN / 4-letter AR)"}</p>
      )}
      <p className="u-quiet u-num" style={{ fontWeight: 700 }}>
        {ar ? `محاولاتك: ${st.guesses[mySide].length}/${WORDLOCK_TRIES} · الطرف الثاني: ${st.guesses[foe].length}/${WORDLOCK_TRIES}` : `You: ${st.guesses[mySide].length}/${WORDLOCK_TRIES} · Partner: ${st.guesses[foe].length}/${WORDLOCK_TRIES}`}
      </p>
      <div className="u-stack" style={{ gap: 6 }} dir={st.lang === "ar" ? "rtl" : "ltr"}>
        {st.guesses[mySide].map((g, gi) => {
          const marks = scoreGuess(st.target, g);
          return (
            <div key={gi} style={{ display: "flex", gap: 6, justifyContent: "center" }}>
              {[...g].map((ch, ci) => (
                <span key={ci} style={{ width: 42, height: 42, display: "grid", placeItems: "center", borderRadius: 10, fontWeight: 900, fontSize: "1.15rem", background: BG[marks[ci]], color: marks[ci] === "near" ? "#1b2445" : "#fff" }}>{ch}</span>
              ))}
            </div>
          );
        })}
      </div>
      {!over && !myDone && (
        <form className="u-stack" style={{ width: "100%" }} onSubmit={(e) => {
          e.preventDefault();
          const clean = val.trim();
          const isArWord = /[\u0600-\u06FF]/.test(clean);
          const pickLang = moves.length === 0 ? (isArWord ? "ar" : "en") : st.lang;
          const needLen = pickLang === "ar" ? 4 : 5;
          if ([...clean].length !== needLen) return;
          vibrate("tap");
          play(moves.length === 0 ? { word: clean, lang: pickLang } : { word: clean });
          setVal("");
        }}>
          <input className="u-field" value={val} dir="auto" maxLength={8} placeholder={moves.length === 0 ? (ar ? "كلمة 4 حروف أو 5 إنكليزي" : "5 letters (EN) or 4 (AR)") : (st.lang === "ar" ? "4 حروف" : "5 letters")} onChange={(e) => setVal(e.target.value)} />
          <button className="u-btn" disabled={[...val.trim()].length < 4}>{ar ? "تخمين" : "Guess"}</button>
        </form>
      )}
      {over && <p className="u-h2">{ar ? `الكلمة: ${st.target}` : `Word: ${st.target}`}</p>}
    </div>
  );
}
