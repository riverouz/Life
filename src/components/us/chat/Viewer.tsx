"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { burst } from "@/lib/burst";
import { parseJarNotes } from "@/lib/duo/jar";
import { reactTo } from "@/lib/duo/store";
import { newThing } from "@/lib/duo/things";
import type { Post } from "@/lib/duo/types";
import { buildJarNote, LOVE_JAR_STORAGE_KEY, prependJarNote } from "@/lib/duo/worldSync";
import { holdStill } from "@/lib/feel";
import { canSaveFile } from "@/lib/saveFile";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { HEART } from "../Meet";
import { BackArrow, Over, Photo } from "../parts";
import type { Us } from "../useUs";
import { when } from "./Line";
import { savePhoto } from "./Menu";

const LOVE = "❤️", CLOSE = 2.5, MOST = 4;

/** One photo at a time on the dark, with the others to either side. Two fingers or two taps bring it closer. */
export function Viewer({ us, all, at, onClose, onShow }: { us: Us; all: readonly Post[]; at: Post; onClose: () => void; /** Leads to where it was sent. */ onShow?: (p: Post) => void }) {
  const { s, w, name, myRole, dir, lang } = us;
  const pics = useMemo(() => all.filter((p) => p.kind === "photo" && !p.gone_at), [all]);
  const [id, setId] = useState(at.id);
  const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [savingPhoto, setSavingPhoto] = useState(false);
  const i = Math.max(0, pics.findIndex((p) => p.id === id)), p = pics[i] ?? at;
  const strip = useRef<HTMLDivElement>(null);
  const first = useRef(at.id);
  useLayoutEffect(() => {
    strip.current?.querySelector(`[data-id="${first.current}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
  }, []);
  useEffect(() => {
    if (pics.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, [contenteditable]")) return;
      let next: Post | undefined;
      if (e.key === "Home") next = pics[0];
      else if (e.key === "End") next = pics[pics.length - 1];
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const step = (e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1);
        next = pics[i + step];
      } else return;
      if (!next || next.id === p.id) return;
      e.preventDefault();
      vibrate("tick");
      setId(next.id);
      strip.current?.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: holdStill() ? "auto" : "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pics, i, dir, p.id]);
  const loved = s.reacts.some((r) => r.post_id === p.id && r.user_id === s.me && r.face === LOVE);
  const theirs = s.reacts.some((r) => r.post_id === p.id && r.user_id !== s.me);
  const saved = savedIds.has(p.id);
  const heart = (e: React.MouseEvent) => {
    vibrate(loved ? "off" : "confirm");
    reactTo(p.id, LOVE);
    if (!loved) burst(e.currentTarget, myRole, 14, "love");
  };
  const saveCaptionToJar = () => {
    if (saved || !p.body?.trim()) return;
    const by = p.author === s.me ? (us.me?.name || (lang === "ar" ? "أنا" : "Me")) : (name || (lang === "ar" ? "شريكي" : "Partner"));
    const note = buildJarNote(p.body, by);
    try {
      const prev = parseJarNotes(localStorage.getItem(LOVE_JAR_STORAGE_KEY));
      const next = prependJarNote(prev, note);
      if (next.length !== prev.length) localStorage.setItem(LOVE_JAR_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    if (s.phase === "paired") void newThing("jar", note.body, { note: note.by }, note.id);
    setSavedIds((prev) => new Set(prev).add(p.id));
    vibrate("done");
    toast("🫙", lang === "ar" ? "انحفظت بجرة الحب" : "Saved to Love Jar");
  };
  return (
    <Over title="" tone="vw" onClose={onClose} head={(leave) => (
      <header className="vw-top">
        <button type="button" data-paper className="u-round" onClick={leave} aria-label={w("back")}><BackArrow /></button>
        <p><b>{p.author === s.me ? w("you") : name}</b><span className="u-num">{when(us, p.created_at)}</span></p>
        {pics.length > 1 && <span className="vw-n u-num" dir="ltr">{i + 1}/{pics.length}</span>}
      </header>
    )}>
      <div className="vw-strip" ref={strip} data-no-pull onScroll={(e) => {
        const el = e.currentTarget, n = Math.min(pics.length - 1, Math.max(0, Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth)))), now = pics[n];
        if (now && now.id !== id) { vibrate("tick"); setId(now.id); }
      }}>
        {pics.map((x, n) => <figure key={x.id} data-id={x.id}>{Math.abs(n - i) < 3 && <Closer on={x.id === p.id}><Photo path={x.photo} /></Closer>}</figure>)}
      </div>
      <div className="vw-foot">
        {p.body && <p key={p.id} dir="auto">{p.body}</p>}
        <div>
          {!p.waiting && <button type="button" data-paper className="u-round" data-on={loved || undefined} aria-pressed={loved} aria-label={w("chat.heart")} onClick={heart}>{HEART}{theirs && <i data-role={us.theirRole} />}</button>}
          {p.body?.trim() && (
            <button type="button" data-paper className="u-round" disabled={saved} aria-label={lang === "ar" ? "حفظ بجرة الحب" : "Save to Love Jar"} onClick={saveCaptionToJar}>
              <span aria-hidden>{saved ? "✓" : "🫙"}</span>
            </button>
          )}
          {canSaveFile() && <button type="button" data-paper className="u-round" disabled={savingPhoto} aria-label={w("chat.save")} onClick={() => { if (savingPhoto) return; setSavingPhoto(true); void savePhoto(us, p).finally(() => setSavingPhoto(false)); }}><Icon name="save" className="size-6" /></button>}
          {onShow && <button type="button" data-paper className="u-round" aria-label={w("chat.show")} onClick={() => { onClose(); onShow(p); }}><Icon name="chat" className="size-6" /></button>}
        </div>
      </div>
    </Over>
  );
}

/** Holds a picture that comes closer under two fingers or two taps, and can be pushed around there. */
function Closer({ on, children }: { on: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef({ k: 1, x: 0, y: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const show = (soft = false) => {
      const { k, x, y } = now.current;
      el.style.transition = soft && !holdStill() ? "transform 0.26s var(--u-out)" : "none";
      el.style.transform = k === 1 ? "" : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(3)})`;
      el.toggleAttribute("data-close", k > 1);
    };
    const keep = () => {
      const n = now.current, mx = (el.clientWidth * (n.k - 1)) / 2, my = (el.clientHeight * (n.k - 1)) / 2;
      n.x = Math.max(-mx, Math.min(mx, n.x));
      n.y = Math.max(-my, Math.min(my, n.y));
    };
    if (!on) { now.current = { k: 1, x: 0, y: 0 }; show(); return; }
    const mid = (e: TouchEvent) => {
      const r = (el.parentElement ?? el).getBoundingClientRect();
      const t = [...e.touches];
      if (!t.length) return { x: 0, y: 0, d: 0 };
      return {
        x: t.reduce((a, b) => a + b.clientX, 0) / t.length - r.left - r.width / 2,
        y: t.reduce((a, b) => a + b.clientY, 0) / t.length - r.top - r.height / 2,
        d: t.length > 1 ? Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) : 0,
      };
    };
    let from: { k: number; x: number; y: number; at: ReturnType<typeof mid> } | null = null, last = 0, moved = false;
    const start = (e: TouchEvent) => { from = { ...now.current, at: mid(e) }; if (e.touches.length === 1) moved = false; };
    const move = (e: TouchEvent) => {
      const m = mid(e);
      if (!from) return;
      if (Math.hypot(m.x - from.at.x, m.y - from.at.y) > 8) moved = true;
      if (e.touches.length < 2 && now.current.k === 1) return;
      e.preventDefault();
      moved = true;
      const k = from.at.d && m.d ? Math.max(1, Math.min(MOST, (from.k * m.d) / from.at.d)) : from.k;
      // What was between the fingers stays between them.
      now.current = { k, x: m.x - ((from.at.x - from.x) * k) / from.k, y: m.y - ((from.at.y - from.y) * k) / from.k };
      keep();
      show();
    };
    const end = (e: TouchEvent) => {
      if (e.touches.length) return void (from = { ...now.current, at: mid(e) });
      const t = Date.now();
      if (now.current.k < 1.08) { now.current = { k: 1, x: 0, y: 0 }; show(true); }
      if (moved || !from) return;
      if (t - last < 300) {
        last = 0;
        vibrate("tick");
        now.current = now.current.k > 1 ? { k: 1, x: 0, y: 0 } : { k: CLOSE, x: -from.at.x * (CLOSE - 1), y: -from.at.y * (CLOSE - 1) };
        keep();
        show(true);
      } else last = t;
    };
    const cancel = () => {
      from = null;
      if (now.current.k < 1.08) { now.current = { k: 1, x: 0, y: 0 }; show(true); }
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", cancel);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", cancel);
    };
  }, [on]);
  return <div className="vw-pic" ref={box}>{children}</div>;
}
