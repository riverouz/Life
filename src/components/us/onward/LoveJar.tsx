"use client";
import { useState } from "react";
import { parseJarNotes, pickRandomNote, type JarNote } from "@/lib/duo/jar";
import { vibrate } from "../../ui";
import { Over } from "../parts";
import type { Us } from "../useUs";

const KEY = "life.love.jar";

/** Sealed appreciation notes: drop sweet notes in, shake/draw one randomly. */
export function LoveJar({ us, close }: { us: Us; close: () => void }) {
  const ar = us.lang === "ar";
  const [notes, setNotes] = useState<JarNote[]>(() => {
    try { return parseJarNotes(localStorage.getItem(KEY)); } catch { return []; }
  });
  const [draft, setDraft] = useState("");
  const [drawn, setDrawn] = useState<JarNote | null>(null);

  const persist = (next: JarNote[]) => {
    setNotes(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };

  return (
    <Over title={ar ? "جرة الحب" : "Love Jar"} tone="u-coral" onClose={close}>
      <div className="u-pad u-stack" style={{ gap: 16 }}>
        <div className="v-box" style={{ textAlign: "center", paddingBlock: 28 }}>
          <div style={{ fontSize: "4rem" }} aria-hidden>🫙</div>
          <p className="u-h2 u-num">{ar ? `${notes.length} رسالة مخبّاة` : `${notes.length} sweet notes`}</p>
          <button className="u-btn" style={{ marginTop: 14 }} disabled={!notes.length} onClick={() => { vibrate("done"); setDrawn(pickRandomNote(notes)); }}>
            {ar ? "اسحب رسالة" : "Draw a note"}
          </button>
        </div>

        {drawn && (
          <div className="v-box u-pop" style={{ background: "#fff6e3", border: "2px solid var(--u-ink)" }}>
            <p style={{ fontSize: "1.15rem", fontWeight: 700 }} dir="auto">{drawn.body}</p>
            <small className="u-quiet">{drawn.by} · {drawn.at.slice(0, 10)}</small>
          </div>
        )}

        <form className="u-stack" onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          vibrate("done");
          persist([{ id: crypto.randomUUID(), body: draft.trim(), by: us.me?.name || (ar ? "أنا" : "Me"), at: new Date().toISOString() }, ...notes]);
          setDraft("");
        }}>
          <textarea className="u-field" rows={3} maxLength={280} dir="auto" value={draft} placeholder={ar ? "اكتب شي حلو تحبه بيهم..." : "Write something sweet you appreciate..."} onChange={(e) => setDraft(e.target.value)} />
          <button className="u-btn" disabled={!draft.trim()}>{ar ? "حطها بالجرة" : "Drop in jar"}</button>
        </form>
      </div>
    </Over>
  );
}
