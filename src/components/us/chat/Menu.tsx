"use client";
import { useEffect, useState } from "react";
import { burst } from "@/lib/burst";
import { addDays, localDay } from "@/lib/dates";
import { canEdit, canKeep } from "@/lib/duo/chat";
import { parseJarNotes } from "@/lib/duo/jar";
import { putJob } from "@/lib/duo/jobs";
import { keepPost, photoUrl, pinPost, reactTo, unsendPost } from "@/lib/duo/store";
import { newThing } from "@/lib/duo/things";
import type { Post } from "@/lib/duo/types";
import { buildJarNote, LOVE_JAR_STORAGE_KEY, prependJarNote } from "@/lib/duo/worldSync";
import { canSaveFile, saveFile } from "@/lib/saveFile";
import { toast } from "@/lib/toast";
import { Icon, type IconName } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, FACES, type Face } from "../Bean";
import { recentEmoji, usedEmoji } from "@/lib/emoji";
import { EmojiPad } from "./Emoji";
import { Pan } from "../parts";
import type { Us } from "../useUs";
import { timeOf } from "./Line";

/** Hands a photo from the chat to the phone's own gallery or to another app. */
export async function savePhoto(us: Us, p: Post): Promise<void> {
  try {
    const url = p.photo ? await photoUrl(p.photo) : null;
    if (!url) throw 0;
    const res = await fetch(url);
    if (!res.ok) throw 0;
    const blob = await res.blob();
    const did = await saveFile(new File([blob], "", { type: blob.type || "image/jpeg" }), `life-${localDay(p.created_at)}-${p.id.slice(0, 4)}.jpg`);
    if (did === "failed") throw 0;
    if (did === "saved") toast("", us.w("chat.saved"));
  } catch {
    toast("", us.w("err.offline"), 3500);
  }
}

const HEARTS = ["❤️", "😂", "😮", "🥺", "👍", "🔥", "🙏"];
/** Held or tapped: a face for it, and what else can be done with it. */
export function Menu({ us, p, quick, onClose, onReply, onEdit }: { us: Us; p: Post; /** The faces I use most. */ quick: Face[]; onClose: () => void; onReply: () => void; onEdit: () => void }) {
  const { s, w, myRole, today, them } = us;
  const ar = us.lang === "ar";
  const [all, setAll] = useState(false);
  const [pad, setPad] = useState(false);
  const [row] = useState(() => [...new Set([...recentEmoji().slice(0, 3), ...HEARTS])].slice(0, 6));
  /** Taking a message back can't be undone, so it takes two taps. */
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => setSure(false), 3500);
    return () => clearTimeout(id);
  }, [sure]);
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); }, []);
  const mine = p.author === s.me, kept = !!p.meta.kept, pinned = !!p.meta.pinned;
  const face = s.reacts.find((r) => r.post_id === p.id && r.user_id === s.me)?.face;
  const pAt = Date.parse(p.created_at), rAt = them?.read_at ? Date.parse(them.read_at) : Number.NaN;
  const read = mine && Number.isFinite(pAt) && Number.isFinite(rAt) && pAt <= rAt;
  const words = p.kind === "text" || p.kind === "todo" || p.kind === "photo" ? p.body : null;
  const saveToJar = (text: string) => {
    const by = mine ? (us.me?.name || (ar ? "أنا" : "Me")) : us.name;
    const note = buildJarNote(text, by);
    try {
      const prev = parseJarNotes(localStorage.getItem(LOVE_JAR_STORAGE_KEY));
      const next = prependJarNote(prev, note);
      if (next.length !== prev.length) {
        localStorage.setItem(LOVE_JAR_STORAGE_KEY, JSON.stringify(next));
      }
    } catch {}
    if (s.phase === "paired") void newThing("jar", note.body, { note: note.by }, note.id);
    vibrate("done");
    toast("🫙", ar ? "انحفظت بجرة الحب" : "Saved to Love Jar");
  };
  const does: { icon: IconName; label: string; go: () => void; bad?: boolean; on?: boolean }[] = [
    { icon: "reply", label: w("chat.reply"), go: onReply },
    ...(canKeep(p) ? [{ icon: "star" as const, label: w(kept ? "chat.unkeep" : "chat.keep"), on: kept, go: () => { vibrate(kept ? "off" : "on"); void keepPost(p.id, !kept); } }] : []),
    ...(canKeep(p) ? [{ icon: "flag" as const, label: ar ? (pinned ? "إلغاء التثبيت" : "تثبيت") : (pinned ? "Unpin" : "Pin"), on: pinned, go: () => { vibrate(pinned ? "off" : "on"); void pinPost(p.id, !pinned); } }] : []),
    ...(p.kind === "text" && words && !p.meta.night ? [{ icon: "heart" as const, label: ar ? "حفظ في جرة الحب" : "Save to Love Jar", go: () => saveToJar(words) }] : []),
    ...(words ? [{ icon: "copy" as const, label: w("chat.copy"), go: () => {
      if (!navigator.clipboard?.writeText) { toast("⚠️", w("err.offline")); return; }
      void navigator.clipboard.writeText(words).then(() => toast("", w("chat.copied")), () => toast("⚠️", w("err.offline")));
    } }] : []),
    ...(now > 0 && canEdit(p, s.me, now) ? [{ icon: "pen" as const, label: w("chat.edit"), go: onEdit }] : []),
    ...(p.kind === "text" && words && !p.meta.night ? [{ icon: "list" as const, label: w("chat.list"), go: () => {
      const title = words.replace(/\s+/g, " ").trim().slice(0, 80);
      void putJob({ id: `j-${crypto.randomUUID()}`, title }, { title, who: "both", day: addDays(today, 7) });
      vibrate("confirm");
      toast("", w("chat.listed"));
    } }] : []),
    ...(p.kind === "photo" && canSaveFile() ? [{ icon: "save" as const, label: w("chat.save"), go: () => void savePhoto(us, p) }] : []),
    ...(mine ? [{ icon: "trash" as const, label: w(sure ? "chat.sure" : "chat.unsend"), bad: true, on: sure, go: () => void unsendPost(p.id) }] : []),
  ];
  const react = (f: string) => {
    vibrate(face === f ? "off" : "confirm");
    reactTo(p.id, f);
    onClose();
    if (face !== f) setTimeout(() => burst(document.getElementById(`m-${p.id}`)?.querySelector(".u-react") ?? document.getElementById(`m-${p.id}`), myRole, 8), 60);
  };
  if (pad) return <Pan onClose={onClose} title={w("chat.emoji")}><EmojiPad us={us} onPick={react} /></Pan>;
  return (
    <Pan onClose={onClose}>
      <div className="e-row">
        {row.map((e) => <button key={e} type="button" data-paper aria-pressed={face === e} onClick={() => { usedEmoji(e); react(e); }}>{e}</button>)}
        <button type="button" data-paper className="c-more" aria-label={w("chat.emoji")} onClick={() => { vibrate("tick"); setPad(true); }}><Icon name="plus" className="size-6" /></button>
      </div>
      <div className="c-faces" data-all={all || undefined}>
        {(all ? FACES : quick).map((f) => (
          <button key={f} type="button" data-paper aria-label={f} aria-pressed={face === f} onClick={() => react(f)}><Bean role={myRole} face={f} size={52} bust /></button>
        ))}
        {!all && <button type="button" data-paper className="c-more" aria-label={w("chat.faces")} onClick={() => { vibrate("tick"); setAll(true); }}><Icon name="plus" className="size-6" /></button>}
      </div>
      <div className="c-does">
        {does.map((d) => <button key={d.icon} type="button" data-paper data-bad={d.bad} data-on={d.on} onClick={() => { if (d.bad) vibrate("warn"); if (d.bad && !sure) return setSure(true); onClose(); d.go(); }}><i><Icon name={d.icon} className="size-6" /></i><b>{d.label}</b></button>)}
      </div>
      <p className="c-when">{timeOf(us, p.created_at)}{mine && !p.waiting && ` · ${w(read ? "chat.read" : "chat.sent")}`}</p>
    </Pan>
  );
}
