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
  if (sub === "eta") return (
    <Pan title={ar ? "بطريقي الك" : "On my way"} onClose={onClose}>
      <div className="up-qchips" style={{ justifyContent: "center", paddingBlock: 12 }}>
        {[10, 20, 30, 45].map((mins) => (
          <button key={mins} type="button" onClick={() => { vibrate("done"); void post({ kind: "text", body: ar ? `بطريقي (${mins} د)` : `On my way (${mins}m)`, meta: { eta: { mins, at: new Date().toISOString() } } }); onClose(); }}>
            {mins}m
          </button>
        ))}
      </div>
    </Pan>
  );
  if (sub === "later") return <QuickLaterSheet ar={ar} initial={draft ?? ""} onClose={onClose} />;

  return (
    <Pan onClose={onClose}>
      <div className="c-plus">
        <PickPhoto className="u-skybg" many onPick={pick}><i>{art("image")}</i><b>{w("chat.photos")}</b></PickPhoto>
        <PickPhoto className="u-blue" camera onPick={pick}><i>{art("camera")}</i><b>{w("chat.shoot")}</b></PickPhoto>
        <button className="u-sun" onClick={go(onFaces)}><i><Bean role={myRole} face="laugh" size={52} bust /></i><b>{w("chat.stickers")}</b></button>
        <button className="u-coral" onClick={() => { vibrate("tap"); setSub("doodle"); }}><i>{art("pen")}</i><b>{ar ? "رسمة" : "Doodle"}</b></button>
        <button className="u-mist" onClick={() => { vibrate("tap"); setSub("todo"); }}><i>{art("check")}</i><b>{ar ? "قائمة" : "Checklist"}</b></button>
        <button className="u-skybg" onClick={() => { vibrate("tap"); setSub("eta"); }}><i>{art("clock")}</i><b>{ar ? "بطريقي" : "On my way"}</b></button>
        {onWhisper && <button className="u-blue" onClick={go(onWhisper)}><i>{art("eye")}</i><b>{ar ? (whisper ? "إلغاء الهمسة" : "همسة") : (whisper ? "No whisper" : "Whisper")}</b></button>}
        <button className="u-sun" onClick={() => { vibrate("tap"); setSub("later"); }}><i><TimeArt size={46} /></i><b>{ar ? "إرسال لاحقا" : "Send later"}</b></button>
        <button className="u-coral" onClick={go(() => show({ k: "vote" }))}><i><VoteArt size={46} /></i><b>{w("vote")}</b></button>
        <button className="u-mist" onClick={go(() => show({ k: "letters" }))}><i><TimeArt size={46} /></i><b>{w("later")}</b></button>
        <button className="u-skybg" onClick={go(() => show({ k: "couch" }))}><i>{art("heart")}</i><b>{ar ? "مشاهدة سوا" : "Watch"}</b></button>
        <button className="u-coral" onClick={go(() => show({ k: "question", day: today }))}><i>{art("mail")}</i><b>{w("q.title")}</b></button>
        <button className="u-mist" onClick={go(() => show({ k: "plate", ...mealNow(today, hour ?? 12) }))}><i><LidArt role={myRole} size={52} /></i><b>{w("plate.hide")}</b></button>
        <button className="u-skybg" onClick={go(() => router.push("/play"))}><i><GameArt kind="four" size={40} /></i><b>{w("tab.play")}</b></button>
        <button className="u-sun" onClick={go(() => show({ k: "jobs" }))}><i>{art("list")}</i><b>{w("jobs")}</b></button>
        <button className="u-coral" onClick={go(() => show({ k: "duel" }))}><i><GameArt kind="tug" size={40} /></i><b>{w("duel")}</b></button>
        <button className="u-blue" onClick={go(() => show({ k: "wear", them: true }))}><i><HangerArt size={46} /></i><b>{w("wear")}</b></button>
        {night?.late
          ? <button className="u-blue" onClick={go(() => show({ k: "night" }))}><i>{art("moon")}</i><b>{w("night")}</b></button>
          : <button className="u-blue" onClick={go(() => show({ k: "album" }))}><i>{art("image")}</i><b>{w("album")}</b></button>}
      </div>
    </Pan>
  );
}

const DOODLE_COLORS = ["#1b2445", "#ff5d4d", "#3f7bf6"];
function DoodleSheet({ ar, onClose, onSend }: { ar: boolean; onClose: () => void; onSend: (s: DoodleStroke[]) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState(DOODLE_COLORS[0]);
  const [strokes, setStrokes] = useState<DoodleStroke[]>([]);
  const cur = useRef<[number, number][] | null>(null);
  const drawAll = (list: DoodleStroke[]) => {
    const ctx = cv.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 300, 240);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    for (const s of list) {
      if (s.pts.length < 2) continue;
      ctx.strokeStyle = s.c;
      ctx.beginPath();
      ctx.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i][0], s.pts[i][1]);
      ctx.stroke();
    }
  };
  const pt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 300, ((e.clientY - r.top) / r.height) * 240];
  };
  return (
    <Pan title={ar ? "رسمة سريعة" : "Mini doodle"} onClose={onClose}>
      <div className="u-stack" style={{ gap: 10, justifyItems: "center" }}>
        <canvas ref={cv} width={300} height={240} className="up-doodle-cv"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); cur.current = [pt(e)]; }}
          onPointerMove={(e) => { if (!cur.current) return; cur.current.push(pt(e)); drawAll([...strokes, { c: color, pts: cur.current }]); }}
          onPointerUp={() => { if (!cur.current) return; const next = [...strokes, { c: color, pts: cur.current }]; cur.current = null; setStrokes(next); drawAll(next); }} />
        <div className="up-qchips" style={{ alignItems: "center" }}>
          {DOODLE_COLORS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => setColor(c)} style={{ background: c, width: 32, height: 32, borderRadius: "50%", padding: 0, border: color === c ? "3px solid var(--u-ink)" : "2px solid transparent" }} />)}
          <button type="button" onClick={() => { const next = strokes.slice(0, -1); setStrokes(next); drawAll(next); }}>{ar ? "تراجع" : "Undo"}</button>
          <button type="button" onClick={() => { setStrokes([]); drawAll([]); }}>{ar ? "مسح" : "Clear"}</button>
        </div>
        <button className="u-btn" disabled={!strokes.length} onClick={() => { vibrate("done"); onSend(compactDoodle(strokes)); }}>{ar ? "إرسال" : "Send"}</button>
      </div>
    </Pan>
  );
}

function ChecklistSheet({ ar, onClose, onSend }: { ar: boolean; onClose: () => void; onSend: (t: string, items: { t: string; done: boolean }[]) => void }) {
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState("");
  const items = lines.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 8).map((t) => ({ t, done: false }));
  return (
    <Pan title={ar ? "قائمة مشتركة" : "Shared checklist"} onClose={onClose}>
      <form className="u-stack" onSubmit={(e) => { e.preventDefault(); if (!items.length) return; vibrate("done"); onSend(title.trim() || (ar ? "قائمة" : "Checklist"), items); }}>
        <input className="u-field" maxLength={60} value={title} dir="auto" placeholder={ar ? "العنوان (مثلاً: مسواك)" : "Title (e.g. Groceries)"} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="u-field" rows={4} value={lines} dir="auto" placeholder={ar ? "عنصر بكل سطر..." : "One item per line..."} onChange={(e) => setLines(e.target.value)} />
        <button className="u-btn" disabled={!items.length}>{ar ? `إرسال (${items.length})` : `Send (${items.length})`}</button>
      </form>
    </Pan>
  );
}

function QuickLaterSheet({ ar, initial, onClose }: { ar: boolean; initial: string; onClose: () => void }) {
  const [body, setBody] = useState(initial);
  const tonight = () => { const d = new Date(); d.setHours(22, 0, 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d; };
  const morning = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; };
  const schedule = (at: Date) => {
    if (!body.trim()) return;
    vibrate("done");
    void putLetter(body.trim(), at);
    toast("⏰", ar ? "انحفظت لوقتها" : "Scheduled");
    onClose();
  };
  return (
    <Pan title={ar ? "إرسال لاحقا" : "Send later"} onClose={onClose}>
      <div className="u-stack">
        <textarea className="u-field" rows={3} maxLength={2000} value={body} dir="auto" placeholder={ar ? "اكتب رسالتك..." : "Write message..."} onChange={(e) => setBody(e.target.value)} />
        <div className="up-qchips" style={{ justifyContent: "center" }}>
          <button type="button" disabled={!body.trim()} onClick={() => schedule(tonight())}>{ar ? "الليلة 22:00" : "Tonight 22:00"}</button>
          <button type="button" disabled={!body.trim()} onClick={() => schedule(morning())}>{ar ? "الصبح 08:00" : "Tomorrow 08:00"}</button>
        </div>
      </div>
    </Pan>
  );
}
