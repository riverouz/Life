"use client";
import { useEffect, useRef, useState } from "react";
import { useDraft } from "@/lib/drafts";
import { rpc } from "@/lib/duo/client";
import { parseJarNotes } from "@/lib/duo/jar";
import { show } from "@/lib/duo/overlay";
import { post, refresh } from "@/lib/duo/store";
import { newThing } from "@/lib/duo/things";
import { buildJarNote, LOVE_JAR_STORAGE_KEY, prependJarNote } from "@/lib/duo/worldSync";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { Over } from "../parts";
import { isStill } from "../pea/stage";
import { Envelope } from "../Question";
import { useNight, type Us } from "../useUs";
import { House, Letter, Moon, Stars } from "./art";

/** Good night. Their house stands across from my window; I write, tuck myself in, and the note flies over. */
export function Night({ us, close }: { us: Us; close: () => void }) {
  const { w, wt, name, myRole, theirRole, them, lang, tryIt } = us;
  const n = useNight(us);
  const [text, setText] = useDraft(`night-${n?.night ?? ""}`);
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const paper = useRef<HTMLDivElement>(null), out = useRef<SVGSVGElement>(null), bird = useRef<HTMLSpanElement>(null), noteRef = useRef<HTMLTextAreaElement>(null);
  if (!n) return null;
  const bed = n.mine && !again;

  const starters = [
    lang === "ar" ? (theirRole === "bride" ? "تصبحين على خير 🌙" : "تصبح على خير 🌙") : "Sweet dreams 🌙",
    lang === "ar" ? "أحلى شي باليوم: " : "Best part of today: ",
    lang === "ar" ? "متحمس لباجر وياك ✨" : "Can't wait for tomorrow ✨",
  ];

  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const note = text.trim();
      const ok = await tryIt(async () => { await rpc("night_put", { p_night: n.night, p_note: note || null }); });
      if (ok) {
        vibrate("done");
        // The paper folds itself up and flies through the window to the other house.
        const a = paper.current?.getBoundingClientRect(), b = out.current?.getBoundingClientRect(), f = bird.current;
        if (note && a && b && f && !isStill() && typeof f.animate === "function") {
          try {
            const w0 = 64, x0 = a.left + a.width / 2 - w0 / 2, y0 = a.top + a.height / 2 - 23, x1 = b.left + b.width * 0.5 - w0 / 2, y1 = b.top + b.height * 0.55;
            f.animate([
              { transform: `translate(${x0}px, ${y0}px) scale(2.6)`, opacity: 0 },
              { transform: `translate(${x0}px, ${y0 - 10}px) scale(1.5)`, opacity: 1, offset: 0.22 },
              { transform: `translate(${x0 + 70}px, ${(y0 + y1) / 2}px) scale(1.1) rotate(16deg)`, opacity: 1, offset: 0.6 },
              { transform: `translate(${x1}px, ${y1}px) scale(.3)`, opacity: 1, offset: 0.96 },
              { transform: `translate(${x1}px, ${y1}px) scale(.2)`, opacity: 0 },
            ], { duration: 950, easing: "ease-in-out" });
          } catch {}
        }
        refresh(["nights"], 0);
        setAgain(false);
      }
    } finally {
      setBusy(false);
    }
  };
  const face: Face = bed ? "sleep" : text ? "happy" : "calm";
  return (
    <Over title={name} tone="nt-over" onClose={close}>
      <div className="nt" data-bed={bed || undefined}>
        <svg ref={out} className="nt-window" viewBox="0 0 390 300" aria-hidden>
          <clipPath id="nt-pane"><rect x={34} y={12} width={322} height={270} rx={26} /></clipPath>
          <g clipPath="url(#nt-pane)">
            <rect width={390} height={300} fill="#1f2a5c" />
            <Stars at={[[70, 60], [122, 36], [168, 92], [210, 42], [92, 128], [326, 150], [60, 176], [246, 82]]} />
            <Moon x={300} y={72} r={27} />
            <path d="M0 250Q120 196 250 226T390 214V300H0Z" fill="#2f6b5c" />
            <House x={195} y={252} role={theirRole} face={n.theirs ? "sleep" : "happy"} lit={!n.theirs} />
            <path d="M0 268Q180 236 390 266V300H0Z" fill="#3f8a6c" />
          </g>
          <rect x={34} y={12} width={322} height={270} rx={26} fill="none" stroke="var(--nt-frame)" strokeWidth={12} /><path d="M20 288H370" stroke="var(--nt-frame)" strokeWidth={16} strokeLinecap="round" />
        </svg>
        <div className="nt-bed">
          <span className="nt-head" aria-hidden /><span className="nt-pillow" aria-hidden />
          <Bean role={myRole} face={face} look={0} size={168} bust className="nt-me" act={bed ? undefined : { key: text ? "w" : "e", do: "nod" }} />
          <div className="nt-blanket u-live" data-role={myRole}>
            {bed ? (
              <div className="nt-said">
                <h2 className="u-h">{w("night.said")}</h2>
                {n.left ? <p>{wt("night.left")}</p> : null}
                {n.waits && <p className="nt-got"><Letter role={theirRole} size={54} /><b>{wt("night.got")}</b></p>}
                {n.left && <button data-paper className="u-btn u-btn-sm" onClick={() => setAgain(true)}><Icon name="pen" className="size-5" />{w("night.change")}</button>}
                <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>
                  {lang === "ar" ? "🎵 أصوات النوم" : "🎵 Sleep Mixer"}
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); void go(); }}>
                <div ref={paper} className="nt-paper st-paper" data-paper>
                  <textarea
                    ref={noteRef}
                    rows={3}
                    maxLength={300}
                    dir={text ? "auto" : undefined}
                    value={text}
                    placeholder={wt("night.note")}
                    aria-label={wt("night.note")}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        void go();
                      } else if (e.key === "Escape" && again) {
                        e.stopPropagation();
                        setAgain(false);
                      }
                    }}
                  />
                </div>
                {!text.trim() && (
                  <div className="st-tools-strip no-scrollbar" style={{ marginTop: "0.45rem" }}>
                    {starters.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        className="st-chip-btn"
                        data-paper
                        onClick={() => {
                          vibrate("tick");
                          setText(starter);
                          requestAnimationFrame(() => noteRef.current?.focus());
                        }}
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginTop: "0.35rem" }}>
                  <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>
                    {lang === "ar" ? "🎵 أصوات النوم" : "🎵 Sleep Mixer"}
                  </button>
                  {text.length > 0 && <small className="u-quiet u-num" dir="ltr">{text.length}/300</small>}
                </div>
                <button data-paper className="u-btn nt-go" disabled={busy}>{wt("night")}</button>
              </form>
            )}
          </div>
        </div>
      </div>
      <span ref={bird} className="nt-bird u-live" aria-hidden><Letter role={myRole} size={64} /></span>
      <span className="n-hidden" aria-live="polite">{n.theirs && them ? wt("night.bed") : ""}</span>
    </Over>
  );
}

/** The first look at the phone after sleeping: the sun comes up and the note from last night opens. */
export function Morning({ us, id, close }: { us: Us; id: string; close: () => void }) {
  const { s, w, name, myRole, theirRole, lang } = us;
  const p = s.posts.find((x) => x.id === id);
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState<Face | null>(null);
  const [savedJar, setSavedJar] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);
  const there = !!p;
  useEffect(() => {
    if (!there) return;
    const t = setTimeout(() => { vibrate("done"); setOpen(true); }, isStill() ? 0 : 900);
    return () => clearTimeout(t);
  }, [there]);
  const saveToJar = () => {
    if (savedJar || !p?.body?.trim()) return;
    const note = buildJarNote(p.body, name || (lang === "ar" ? "شريكي" : "Partner"));
    try {
      const prev = parseJarNotes(localStorage.getItem(LOVE_JAR_STORAGE_KEY));
      const next = prependJarNote(prev, note);
      if (next.length !== prev.length) localStorage.setItem(LOVE_JAR_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    if (s.phase === "paired") void newThing("jar", note.body, { note: note.by }, note.id);
    setSavedJar(true);
    vibrate("done");
    toast("🫙", lang === "ar" ? "انحفظت بجرة الحب" : "Saved to Love Jar");
  };
  const answer = (face: Face) => {
    setSaid(face);
    vibrate("confirm");
    void post({ kind: "sticker", meta: { face }, reply: id });
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => close(), 1100);
  };
  return (
    <Over title={w("night.up")} tone="mo-over" onClose={close}>
      <div className="mo">
        <svg className="mo-sky" viewBox="0 0 390 420" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <g className="u-live mo-sun"><circle cx={195} cy={250} r={96} fill="#ffe08a" />{[...Array(12)].map((_, i) => <path key={i} d="M195 128v-26" stroke="#ffe08a" strokeWidth={12} strokeLinecap="round" transform={`rotate(${i * 30} 195 250)`} />)}</g>
          <path d="M0 300Q110 238 220 284T390 262V420H0Z" fill="var(--u-grass-2)" /><path d="M0 356Q150 306 390 344V420H0Z" fill="var(--u-grass)" />
        </svg>
        <Bean role={myRole} face={said ?? (open ? "love" : "sleep")} size={132} className="mo-me" act={open ? { key: said ?? "up", do: said ? "party" : ["hop", "wave"] } : undefined} />
        <div className="mo-letter" data-open={open || undefined}><Envelope role={theirRole} is={open ? "open" : "sealed"} wide letter={open && p ? <><small>{name}</small><p dir="auto">{p.body}</p></> : undefined} /></div>
        {open && p?.body?.trim() && (
          <div style={{ display: "flex", justifyContent: "center", position: "relative", zIndex: 2 }}>
            <button type="button" className="st-chip-btn" data-paper disabled={savedJar} onClick={saveToJar}>
              {savedJar ? (lang === "ar" ? "انحفظت ✓" : "Saved ✓") : (lang === "ar" ? "🫙 حفظ بجرة الحب" : "🫙 Save to Love Jar")}
            </button>
          </div>
        )}
        <div className="mo-say" data-on={open || undefined}>{(["kiss", "love", "laugh"] as const).map((f) => <button key={f} data-paper aria-label={lang === "ar" ? (f === "kiss" ? "قبلة" : f === "love" ? "حب" : "ضحكة") : f} aria-pressed={said === f} disabled={!open || !!said} onClick={() => answer(f)}><Bean role={myRole} face={f} size={78} bust /></button>)}</div>
      </div>
    </Over>
  );
}
