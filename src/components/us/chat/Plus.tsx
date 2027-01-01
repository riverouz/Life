"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { compactDoodle, type DoodleStroke } from "@/lib/duo/chatExtras";
import { putLetter } from "@/lib/duo/letters";
import { show } from "@/lib/duo/overlay";
import { mealNow } from "@/lib/duo/rules";
import { post } from "@/lib/duo/store";
import { toast } from "@/lib/toast";
import { Icon, type IconName } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { LidArt } from "../cake/art";
import { GameArt } from "../games/art";
import { Pan, PickPhoto } from "../parts";
import { HangerArt, TimeArt, VoteArt } from "../onward/art";
import { useHour, useNight, type Us } from "../useUs";

type Sub = "menu" | "doodle" | "todo" | "eta" | "later";

/** Everything there is to send or start from the chat. */
export function Plus({ us, draft, whisper, onWhisper, onClose, onPick, onFaces }: { us: Us; draft?: string; whisper?: boolean; onWhisper?: () => void; onClose: () => void; onPick: (b: Blob) => void; onFaces: () => void }) {
  const { w, today, myRole, lang } = us;
  const router = useRouter();
  const night = useNight(us);
  const hour = useHour();
  const [sub, setSub] = useState<Sub>("menu");
  const ar = lang === "ar";
  const art = (name: IconName): ReactNode => <Icon name={name} className="size-8" />;
  const go = (f: () => void) => () => { onClose(); f(); };
  const pick = (b: Blob) => { onClose(); onPick(b); };

  if (sub === "doodle") return <DoodleSheet ar={ar} onClose={onClose} onSend={(strokes) => { void post({ kind: "text", body: ar ? "رسمة" : "Doodle", meta: { doodle: strokes } }); onClose(); }} />;
  if (sub === "todo") return <ChecklistSheet ar={ar} onClose={onClose} onSend={(title, items) => { void post({ kind: "todo", body: title, meta: { items } }); onClose(); }} />;
  if (sub === "eta") return <EtaSheet ar={ar} onClose={onClose} />;
  if (sub === "later") return <QuickLaterSheet ar={ar} initial={draft ?? ""} onClose={onClose} />;

  return (
    <Pan onClose={onClose}>
      <div className="st-plus-sections">
        <section className="st-plus-group">
          <h3 className="st-micro">{ar ? "إرسال وتعبير" : "Send & Express"}</h3>
          <div className="c-plus st-plus-grid">
            <PickPhoto className="u-skybg" many onPick={pick}><i>{art("image")}</i><b>{w("chat.photos")}</b></PickPhoto>
            <PickPhoto className="u-blue" camera onPick={pick}><i>{art("camera")}</i><b>{w("chat.shoot")}</b></PickPhoto>
            <button type="button" data-paper className="u-sun" onClick={go(onFaces)}><i><Bean role={myRole} face="laugh" size={50} bust /></i><b>{w("chat.stickers")}</b></button>
            <button type="button" data-paper className="u-coral" onClick={() => { vibrate("tap"); setSub("doodle"); }}><i>{art("pen")}</i><b>{ar ? "رسمة" : "Doodle"}</b></button>
            <button type="button" data-paper className="u-mist" onClick={() => { vibrate("tap"); setSub("todo"); }}><i>{art("check")}</i><b>{ar ? "قائمة" : "Checklist"}</b></button>
            <button type="button" data-paper className="u-skybg" onClick={() => { vibrate("tap"); setSub("eta"); }}><i>{art("clock")}</i><b>{ar ? "بطريقي" : "On my way"}</b></button>
            {onWhisper && <button type="button" data-paper className="u-blue" onClick={go(onWhisper)}><i>{art("eye")}</i><b>{ar ? (whisper ? "إلغاء الهمسة" : "همسة") : (whisper ? "No whisper" : "Whisper")}</b></button>}
            <button type="button" data-paper className="u-sun" onClick={() => { vibrate("tap"); setSub("later"); }}><i><TimeArt size={44} /></i><b>{ar ? "إرسال لاحقا" : "Send later"}</b></button>
          </div>
        </section>

        <section className="st-plus-group">
          <h3 className="st-micro">{ar ? "لعب ولحظات" : "Play & Moments"}</h3>
          <div className="c-plus st-plus-grid">
            <button type="button" data-paper className="u-skybg" onClick={go(() => router.push("/play"))}><i><GameArt kind="four" size={40} /></i><b>{w("tab.play")}</b></button>
            <button type="button" data-paper className="u-coral" onClick={go(() => show({ k: "question", day: today }))}><i>{art("mail")}</i><b>{w("q.title")}</b></button>
            <button type="button" data-paper className="u-mist" onClick={go(() => show({ k: "plate", ...mealNow(today, hour ?? 12) }))}><i><LidArt role={myRole} size={48} /></i><b>{w("plate.hide")}</b></button>
            <button type="button" data-paper className="u-skybg" onClick={go(() => show({ k: "couch" }))}><i>{art("heart")}</i><b>{ar ? "مشاهدة سوا" : "Watch"}</b></button>
            <button type="button" data-paper className="u-coral" onClick={go(() => show({ k: "vote" }))}><i><VoteArt size={44} /></i><b>{w("vote")}</b></button>
            <button type="button" data-paper className="u-mist" onClick={go(() => show({ k: "letters" }))}><i><TimeArt size={44} /></i><b>{w("later")}</b></button>
          </div>
        </section>

        <section className="st-plus-group">
          <h3 className="st-micro">{ar ? "سوا" : "Together"}</h3>
          <div className="c-plus st-plus-grid">
            <button type="button" data-paper className="u-sun" onClick={go(() => show({ k: "jobs" }))}><i>{art("list")}</i><b>{w("jobs")}</b></button>
            <button type="button" data-paper className="u-coral" onClick={go(() => show({ k: "duel" }))}><i><GameArt kind="tug" size={40} /></i><b>{w("duel")}</b></button>
            <button type="button" data-paper className="u-blue" onClick={go(() => show({ k: "wear", them: true }))}><i><HangerArt size={44} /></i><b>{w("wear")}</b></button>
            {night?.late
              ? <button type="button" data-paper className="u-blue" onClick={go(() => show({ k: "night" }))}><i>{art("moon")}</i><b>{w("night")}</b></button>
              : <button type="button" data-paper className="u-blue" onClick={go(() => show({ k: "album" }))}><i>{art("image")}</i><b>{w("album")}</b></button>}
          </div>
        </section>
      </div>
    </Pan>
  );
}

const DOODLE_COLORS = ["#1b2445", "#e85342", "#3f7bf6", "#2d9d66", "#f0932b", "#8c52ff"] as const;
const DOODLE_WIDTHS = [3, 5, 9] as const;

function DoodleSheet({ ar, onClose, onSend }: { ar: boolean; onClose: () => void; onSend: (s: DoodleStroke[]) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState<string>(DOODLE_COLORS[0]);
  const [width, setWidth] = useState<number>(DOODLE_WIDTHS[1]);
  const [strokes, setStrokes] = useState<DoodleStroke[]>([]);
  const cur = useRef<[number, number][] | null>(null);
  const clearedRef = useRef<DoodleStroke[] | null>(null);
  const drawAll = (list: DoodleStroke[]) => {
    const ctx = cv.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 300, 240);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of list) {
      if (s.pts.length < 2) continue;
      ctx.strokeStyle = s.c;
      ctx.lineWidth = s.w || 4;
      ctx.beginPath();
      ctx.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i][0], s.pts[i][1]);
      ctx.stroke();
    }
  };
  const pt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return [150, 120];
    const x = Math.min(300, Math.max(0, ((e.clientX - r.left) / r.width) * 300));
    const y = Math.min(240, Math.max(0, ((e.clientY - r.top) / r.height) * 240));
    return [x, y];
  };
  const canUndo = strokes.length > 0 || (clearedRef.current?.length ?? 0) > 0;
  const hasInk = strokes.some((s) => s.pts.length >= 2);
  return (
    <Pan title={ar ? "رسمة سريعة" : "Mini doodle"} onClose={onClose}>
      <div className="u-stack" style={{ gap: 10, justifyItems: "center" }}>
        <canvas ref={cv} width={300} height={240} className="up-doodle-cv st-paper" data-firm data-no-pull style={{ touchAction: "none" }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); cur.current = [pt(e)]; }}
          onPointerMove={(e) => { if (!cur.current) return; cur.current.push(pt(e)); drawAll([...strokes, { c: color, w: width, pts: cur.current }]); }}
          onPointerUp={() => {
            if (!cur.current) return;
            const pts = cur.current.length === 1 ? [cur.current[0], [cur.current[0][0] + 0.5, cur.current[0][1] + 0.5] as [number, number]] : cur.current;
            const next = [...strokes, { c: color, w: width, pts }];
            cur.current = null;
            clearedRef.current = null;
            setStrokes(next);
            drawAll(next);
          }}
          onPointerCancel={() => { cur.current = null; drawAll(strokes); }} />
        <div className="up-qchips" style={{ alignItems: "center", justifyContent: "center" }}>
          {DOODLE_COLORS.map((c) => (
            <button key={c} type="button" data-paper aria-label={c} aria-pressed={color === c} onClick={() => { vibrate("tick"); setColor(c); }} style={{ background: c, width: 30, height: 30, borderRadius: "50%", padding: 0, border: color === c ? "3px solid var(--u-ink)" : "2px solid #fff" }} />
          ))}
        </div>
        <div className="up-qchips" style={{ alignItems: "center", justifyContent: "center" }}>
          {DOODLE_WIDTHS.map((bw) => (
            <button key={bw} type="button" data-paper aria-pressed={width === bw} style={width === bw ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { vibrate("tick"); setWidth(bw); }}>
              <span style={{ display: "inline-block", width: bw + 6, height: bw + 2, borderRadius: 999, background: "currentColor", verticalAlign: "middle" }} />
            </button>
          ))}
          <button type="button" data-paper disabled={!canUndo} onClick={() => {
            if (strokes.length === 0 && clearedRef.current?.length) {
              const restored = clearedRef.current;
              clearedRef.current = null;
              setStrokes(restored);
              drawAll(restored);
              return;
            }
            const next = strokes.slice(0, -1);
            setStrokes(next);
            drawAll(next);
          }}>{ar ? "تراجع" : "Undo"}</button>
          <button type="button" data-paper disabled={!strokes.length} onClick={() => { if (strokes.length) clearedRef.current = strokes; setStrokes([]); drawAll([]); }}>{ar ? "مسح" : "Clear"}</button>
        </div>
        <button type="button" data-paper className="u-btn" disabled={!hasInk} onClick={() => { const packed = compactDoodle(strokes); if (!packed.length) return; vibrate("done"); onSend(packed); }}>{ar ? "إرسال" : "Send"}</button>
      </div>
    </Pan>
  );
}

function EtaSheet({ ar, onClose }: { ar: boolean; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  return (
    <Pan title={ar ? "بطريقي الك" : "On my way"} onClose={onClose}>
      <div className="u-stack" style={{ gap: 12, paddingBlock: 8 }}>
        <input
          className="u-field"
          maxLength={60}
          value={note}
          dir="auto"
          placeholder={ar ? "ملاحظة سريعة (مثلاً: جايب شاي)" : "Optional note (e.g. bringing tea)"}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && note) {
              e.preventDefault();
              e.stopPropagation();
              setNote("");
            }
          }}
        />
        <div className="up-qchips" style={{ justifyContent: "center" }}>
          {[5, 10, 15, 20, 30, 45].map((mins) => (
            <button
              key={mins}
              type="button"
              data-paper
              className="st-chip-btn"
              disabled={sending}
              onClick={() => {
                if (sending) return;
                setSending(true);
                vibrate("done");
                const extra = note.trim();
                const body = ar
                  ? `بطريقي (${mins} د)${extra ? ` · ${extra}` : ""}`
                  : `On my way (${mins}m)${extra ? ` · ${extra}` : ""}`;
                void post({ kind: "text", body, meta: { eta: { mins, at: new Date().toISOString() } } })
                  .then(() => onClose())
                  .catch(() => toast("⚠️", ar ? "ما كدرنا نرسل" : "Could not send"))
                  .finally(() => setSending(false));
              }}
            >
              {mins}m
            </button>
          ))}
        </div>
      </div>
    </Pan>
  );
}

function ChecklistSheet({ ar, onClose, onSend }: { ar: boolean; onClose: () => void; onSend: (t: string, items: { t: string; done: boolean }[]) => void }) {
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState("");
  const items = lines.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 8).map((t) => ({ t, done: false }));
  const submit = () => {
    if (!items.length) return;
    vibrate("done");
    onSend(title.trim() || (ar ? "قائمة" : "Checklist"), items);
  };
  return (
    <Pan title={ar ? "قائمة مشتركة" : "Shared checklist"} onClose={onClose}>
      <form className="u-stack" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input className="u-field" maxLength={60} value={title} dir="auto" placeholder={ar ? "العنوان (مثلاً: مسواك)" : "Title (e.g. Groceries)"} onChange={(e) => setTitle(e.target.value)} />
        <textarea
          className="u-field"
          rows={4}
          value={lines}
          dir="auto"
          placeholder={ar ? "عنصر بكل سطر..." : "One item per line..."}
          onChange={(e) => setLines(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && items.length) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="submit" data-paper className="u-btn" disabled={!items.length}>{ar ? `إرسال (${items.length})` : `Send (${items.length})`}</button>
      </form>
    </Pan>
  );
}

function QuickLaterSheet({ ar, initial, onClose }: { ar: boolean; initial: string; onClose: () => void }) {
  const [body, setBody] = useState(initial);
  const [saving, setSaving] = useState(false);
  const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000);
  const tonight = () => { const d = new Date(); d.setHours(22, 0, 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d; };
  const morning = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; };
  const schedule = async (at: Date) => {
    if (saving || !body.trim()) return;
    setSaving(true);
    try {
      vibrate("done");
      await putLetter(body.trim(), at);
      toast("⏰", ar ? "انحفظت لوقتها" : "Scheduled");
      onClose();
    } catch {
      toast("⚠️", ar ? "ما كدرنا نحفظ" : "Could not schedule");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Pan title={ar ? "إرسال لاحقا" : "Send later"} onClose={onClose}>
      <div className="u-stack">
        <textarea
          className="u-field"
          rows={3}
          maxLength={2000}
          value={body}
          dir="auto"
          placeholder={ar ? "اكتب رسالتك..." : "Write message..."}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && body) {
              e.preventDefault();
              e.stopPropagation();
              setBody("");
            } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && body.trim()) {
              e.preventDefault();
              void schedule(inHours(1));
            }
          }}
        />
        <div className="up-qchips" style={{ justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" data-paper disabled={saving || !body.trim()} onClick={() => void schedule(inHours(1))}>{ar ? "بعد ساعة" : "In 1h"}</button>
          <button type="button" data-paper disabled={saving || !body.trim()} onClick={() => void schedule(inHours(3))}>{ar ? "بعد 3 ساعات" : "In 3h"}</button>
          <button type="button" data-paper disabled={saving || !body.trim()} onClick={() => void schedule(tonight())}>{ar ? "الليلة 22:00" : "Tonight 22:00"}</button>
          <button type="button" data-paper disabled={saving || !body.trim()} onClick={() => void schedule(morning())}>{ar ? "الصبح 08:00" : "Tomorrow 08:00"}</button>
        </div>
      </div>
    </Pan>
  );
}
