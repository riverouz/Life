"use client";
import { useEffect, useRef, useState } from "react";
import { formatDay, localDay } from "@/lib/dates";
import { parseJarNotes, pickRandomNote, type JarNote } from "@/lib/duo/jar";
import { post } from "@/lib/duo/store";
import { newThing, putThing } from "@/lib/duo/things";
import { jarNotesFromThings } from "@/lib/duo/worldSync";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import { JarArt } from "../art/StudioArt";
import { Over } from "../parts";
import type { Us } from "../useUs";

const KEY = "life.love.jar";

/** Sealed appreciation notes: synced via duo_things when paired with localStorage fallback. */
export function LoveJar({ us, close }: { us: Us; close: () => void }) {
  const { s, lang, me } = us;
  const ar = lang === "ar";
  const paired = s.phase === "paired";
  const myName = me?.name || (ar ? "أنا" : "Me");

  const [localNotes, setLocalNotes] = useState<JarNote[]>(() => {
    try { return parseJarNotes(localStorage.getItem(KEY)); } catch { return []; }
  });
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<"all" | "mine" | "theirs">("all");
  const [drawn, setDrawn] = useState<JarNote | null>(null);
  const [shake, setShake] = useState(0);
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(shakeTimer.current), []);

  const persistLocal = (next: JarNote[]) => {
    setLocalNotes(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };

  const allNotes = paired ? jarNotesFromThings(s.things, localNotes) : localNotes;
  const notes = allNotes.filter((n) =>
    filter === "all" ? true : filter === "mine" ? (n.by === myName || n.by === "Me" || n.by === "أنا") : (n.by !== myName && n.by !== "Me" && n.by !== "أنا"),
  );

  const draw = () => {
    if (!notes.length) return;
    vibrate("done");
    setShake((k) => k + 1);
    clearTimeout(shakeTimer.current);
    shakeTimer.current = setTimeout(() => setDrawn(pickRandomNote(notes)), 220);
  };

  const addNote = (body: string) => {
    const id = crypto.randomUUID();
    const note: JarNote = { id, body, by: myName, at: new Date().toISOString() };
    persistLocal([note, ...localNotes]);
    if (paired) void newThing("jar", body, { note: myName }, id);
  };

  const removeNote = (id: string) => {
    vibrate("off");
    persistLocal(localNotes.filter((n) => n.id !== id));
    const synced = s.things.find((t) => t.id === id && t.list === "jar");
    if (paired && synced) void putThing(synced, { gone: true });
    if (drawn?.id === id) setDrawn(null);
  };

  return (
    <Over title={ar ? "جرة الحب" : "Love Jar"} tone="u-coral" onClose={close}>
      <div className="u-pad u-stack" style={{ gap: 14 }}>
        {paired && (
          <div className="st-seg" role="group" aria-label={ar ? "تصفية الرسايل" : "Filter notes"} style={{ justifySelf: "center" }}>
            <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>{ar ? "الكل" : "All"}</button>
            <button type="button" aria-pressed={filter === "mine"} onClick={() => setFilter("mine")}>{ar ? "مني" : "Mine"}</button>
            <button type="button" aria-pressed={filter === "theirs"} onClick={() => setFilter("theirs")}>{ar ? "منهم" : "Theirs"}</button>
          </div>
        )}

        <div className="st-paper" style={{ textAlign: "center", paddingBlock: 24, paddingInline: 16 }}>
          <div key={shake} className={shake ? "st-jar-shake" : undefined} style={{ display: "inline-grid", placeItems: "center" }}>
            <JarArt size={88} />
          </div>
          <p className="u-h2 u-num" style={{ marginTop: 8 }}>{ar ? `${notes.length} رسالة مخبّاة` : `${notes.length} sweet notes`}</p>
          <button type="button" className="u-btn" style={{ marginTop: 12 }} disabled={!notes.length} onClick={draw}>
            {ar ? "اسحب رسالة" : "Draw a note"}
          </button>
        </div>

        {drawn && (
          <div className="st-paper u-pop" style={{ padding: "1rem", background: "var(--st-mood-bg)", borderColor: "var(--st-mood-lip)", boxShadow: "0 3px 0 var(--st-mood-lip)" }}>
            <p style={{ fontSize: "1.15rem", fontWeight: 700 }} dir="auto">{drawn.body}</p>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 10 }}>
              <small className="u-quiet">{drawn.by} · {formatDay(localDay(drawn.at), { day: "numeric", month: "short" })}</small>
              <div style={{ display: "flex", gap: 6 }}>
                {paired && (
                  <button
                    type="button"
                    className="st-chip-btn"
                    onClick={() => {
                      vibrate("confirm");
                      void post({ kind: "text", body: `🫙 ${drawn.body}` });
                      toast("💌", ar ? "انرسلت للشات" : "Sent to chat");
                    }}
                  >
                    {ar ? "للشات" : "Send to chat"}
                  </button>
                )}
                {(drawn.by === myName || drawn.by === "Me" || drawn.by === "أنا" || !paired) && (
                  <button type="button" className="st-chip-btn" aria-label={us.w("delete")} onClick={() => removeNote(drawn.id)}>
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <form className="st-paper u-stack" style={{ padding: "1rem" }} onSubmit={(e) => {
          e.preventDefault();
          const body = draft.trim();
          if (!body) return;
          vibrate("done");
          addNote(body);
          setDraft("");
          toast("🫙", ar ? "انحفظت بالجرة" : "Dropped in jar");
        }}>
          <textarea className="u-field" rows={3} maxLength={280} dir="auto" value={draft} placeholder={ar ? "اكتب شي حلو تحبه بيهم..." : "Write something sweet you appreciate..."} onChange={(e) => setDraft(e.target.value)} />
          <button className="u-btn" disabled={!draft.trim()}>{ar ? "حطها بالجرة" : "Drop in jar"}</button>
        </form>
      </div>
    </Over>
  );
}
