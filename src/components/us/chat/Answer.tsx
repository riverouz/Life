"use client";
import { useEffect, useRef, useState } from "react";
import { useDraft } from "@/lib/drafts";
import { post, sendLive, tellRead } from "@/lib/duo/store";
import type { Post } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { useBackClose, vibrate } from "../../ui";
import { Bean, BeanShape, isFace, type Face } from "../Bean";
import { markRead, unread } from "../news";
import { Photo } from "../parts";
import type { Us } from "../useUs";

const QUICK: Face[] = ["laugh", "love", "kiss", "shock", "grumpy", "cry"];
/**
 * Their message, answered right here over the game: what they wrote since it came, a face or a few words back,
 * and the game goes on underneath. The words are the chat's own half-written ones, so nothing is lost between the two.
 */
export function Answer({ us, posts, onChat, onClose }: { us: Us; /** What they sent, the oldest first. */ posts: Post[]; onChat: () => void; onClose: () => void }) {
  const { w, name, myRole, theirRole } = us;
  const [text, setText] = useDraft("chat");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  useBackClose(true, onClose);
  const input = useRef<HTMLInputElement>(null), typed = useRef(0), shut = useRef(onClose);
  useEffect(() => { shut.current = onClose; });
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.activeElement === input.current && input.current?.value) {
        e.preventDefault();
        setText("");
        return;
      }
      shut.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setText]);
  const last = posts.at(-1), at = last?.created_at, n = posts.length;
  // Read here is read. With older ones still waiting, or something to look at or listen to, the chat keeps its mark.
  const all = posts.every((p) => p.kind === "text" || p.kind === "sticker") && unread(us) <= n;
  useEffect(() => { if (at && all) { markRead(at); tellRead(at); } }, [at, all]);
  // Said so for a moment, and gone.
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => shut.current(), 800);
    return () => clearTimeout(id);
  }, [sent]);
  const go = async (p: Parameters<typeof post>[0], clearDraft = false) => {
    if (sent || sending) return;
    setSending(true);
    vibrate("confirm");
    try {
      await post(p);
      if (clearDraft) setText("");
      setSent(true);
      input.current?.blur();
    } catch {
      toast("⚠️", w("err.offline"));
    } finally {
      setSending(false);
    }
  };
  const send = () => { const body = text.trim(); if (!body) return; void go({ kind: "text", body }, true); };
  const quickReplies = us.lang === "ar"
    ? ["👍 ثواني وجايك", "❤️ أحبك، نكمل اللعب"]
    : ["👍 One sec!", "❤️ Love it, play on!"];
  return (
    <div className="u x-answer" role="dialog" aria-label={name}>
      {sent ? <p className="x-sent u-pop" role="status"><Icon name="check" className="size-6" />{w("chat.sent")}</p> : (
        <div className="x-box st-paper" data-paper>
          <div className="x-top">
            <Bean role={theirRole} face={isFace(last?.meta.face) ? last.meta.face : "happy"} size={48} bust />
            <button type="button" className="x-said-by" onClick={onChat} aria-label={w("chat.show")}>
              <b>{name}</b>
              {posts.slice(-3).map((p) => <span key={p.id} dir="auto">{p.kind === "photo" && <Photo path={p.photo} />}{p.body || (p.kind === "photo" ? null : p.kind === "voice" ? w("voice") : isFace(p.meta.face) ? <Bean role={theirRole} face={p.meta.face} size={48} bust /> : null)}</span>)}
            </button>
            <button type="button" className="u-round" onClick={onClose} aria-label={w("close")}><Icon name="close" className="size-6" /></button>
          </div>
          <div className="x-quick">{QUICK.map((f) => <button key={f} type="button" disabled={sending} aria-label={f} onClick={() => void go({ kind: "sticker", meta: { face: f } })}><svg viewBox="-62 -156 124 124" aria-hidden><BeanShape role={myRole} face={f} legs={false} /></svg></button>)}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
            {quickReplies.map((label) => (
              <button key={label} type="button" className="st-chip-btn" data-paper disabled={sending} onClick={() => void go({ kind: "text", body: label })}>{label}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input ref={input} className="u-field" dir="auto" maxLength={2000} value={text} placeholder={w("chat.write")} aria-label={w("chat.write")} enterKeyHint="send" autoComplete="off"
              onChange={(e) => { setText(e.target.value); if (Date.now() - typed.current > 2000) { typed.current = Date.now(); sendLive("typing"); } }} />
            <button type="submit" className="u-round" data-role={myRole} disabled={sending || !text.trim()} aria-label={w("send")}><Icon name="send" className="size-6" /></button>
          </form>
          {text.length > 1600 && <small className="u-num" dir="ltr" style={{ justifySelf: "end", opacity: 0.7 }}>{text.length}/2000</small>}
        </div>
      )}
    </div>
  );
}
