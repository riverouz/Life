"use client";
import { useDraft } from "@/lib/drafts";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { byDay, firstNew, lastRead, rowsOf, type Row } from "@/lib/duo/chat";
import { openGame, takeJump } from "@/lib/duo/overlay";
import { isPinned } from "@/lib/duo/chatExtras";
import { editPost, loadAround, loadOlder, peekDuo, pinPost, post, postBatch, sendLive, setPlace, tellRead } from "@/lib/duo/store";
import type { Post } from "@/lib/duo/types";
import { playVoice, stopVoice, useVoice, whenEnded } from "@/lib/duo/voice";
import { holdStill } from "@/lib/feel";
import { noteHeight, onKeyboardGone } from "@/lib/keyboard";
import { toast } from "@/lib/toast";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { nextTabId } from "../Segments";
import { Bean, FACES, isFace, type Face } from "./Bean";
import { EmojiPad } from "./chat/Emoji";
import { DayMark, gist, Line, when } from "./chat/Line";
import { Menu } from "./chat/Menu";
import { Plus } from "./chat/Plus";
import { Room } from "./chat/Room";
import { Viewer } from "./chat/Viewer";
import { GameArt } from "./games/art";
import { isKind } from "./games/view";
import { HereButtons } from "./Meet";
import { markRead, readAt } from "./news";
import { Pan, PickPhoto } from "./parts";
import { useUs } from "./useUs";
import { RecordBar, useRecorder } from "./Voice";
import { PulsePad } from "./Pulse";

const QUICK: Face[] = ["love", "laugh", "kiss", "wink", "shock"];
/** The writing line is the last thing on the page, however tall it is, so the end of the page is the newest message right above it. */
const toEnd = (behavior: "instant" | "smooth" = "instant") => window.scrollTo({ top: document.documentElement.scrollHeight, behavior });
/** A message without its last letter, or its last emoji whole. */
const cutLast = (t: string) => (typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)].slice(0, -1).map((x) => x.segment).join("") : [...t].slice(0, -1).join(""));
/** More than fits on the tallest phone. */
const FIRST = 24;
type Pic = { id: string; blob: Blob; url: string; w: number; h: number };

export function composerCounterText(len: number, limit = 2000, threshold = 1600): string | null {
  return len >= threshold ? `${len}/${limit}` : null;
}

export function Chat() {
  const us = useUs();
  const router = useRouter();
  const { s, w, wt, theirRole, name } = us;
  const [text, setText] = useDraft("chat");
  const [replyTo, setReplyTo] = useDraft("chat-reply");
  const reply = s.posts.find((p) => p.id === replyTo) ?? null;
  const setReply = (p: Post | null) => setReplyTo(p?.id ?? "");
  // What was being written waits untouched while a sent message is put right.
  const [edit, setEdit] = useState<{ p: Post; text: string } | null>(null);
  const [whisper, setWhisper] = useState(false);
  const [pics, setPics] = useState<Pic[]>([]);
  const picsRef = useRef<Pic[]>(pics);
  useEffect(() => { picsRef.current = pics; }, [pics]);
  const [menu, setMenu] = useState<Post | null>(null);
  const [open, setOpen] = useState<"stickers" | "emoji" | "plus" | "room" | null>(null);
  const [zoom, setZoom] = useState<Post | null>(null);
  const [typing, setTyping] = useState(false);
  /** A tap on a message takes the keyboard away first. The bar below grows back only once that tap has landed, or it would push the message out from under it. */
  const left = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);
  const hitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const jumpTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [more, setMore] = useState(true);
  /** Scrolled up to read: when that began, so what comes in meanwhile can be counted. */
  const [away, setAway] = useState<number | null>(null);
  const near = useRef(true);
  /** Well away from the end, reading: the faces make room for the messages. */
  const [far, setFar] = useState(false);
  /** At the very end, with nothing below. */
  const resting = useRef(true), feed = useRef<HTMLDivElement>(null);
  const typed = useRef(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const last = s.posts[s.posts.length - 1];

  useEffect(() => {
    setPlace("chat");
    return () => setPlace(null);
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(left.current);
      clearTimeout(hitTimer.current);
      clearTimeout(jumpTimer.current);
      picsRef.current.forEach((x) => URL.revokeObjectURL(x.url));
    };
  }, []);
  // Where I had read to when the chat opened. Taken before anything here is marked as read.
  const [from, setFrom] = useState("");
  useLayoutEffect(() => { setFrom(readAt()); }, []);
  const newest = firstNew(s.posts, s.me, from);
  // The last screenful first, so the chat is there at once, and what lies above it a moment later.
  const [whole, setWhole] = useState(false);
  useEffect(() => { const id = setTimeout(() => startTransition(() => setWhole(true)), 60); return () => clearTimeout(id); }, []);
  const rows = useMemo(() => rowsOf(s.posts), [s.posts]);
  const holds = (x: { p: Post; more: Post[] }, id: string | null) => !!id && (x.p.id === id || x.more.some((m) => m.id === id));
  const skip = whole ? 0 : Math.max(0, Math.min(rows.length - FIRST, newest ? rows.findIndex((x) => holds(x, newest)) - 1 : Infinity));
  useLayoutEffect(() => { if (whole && near.current) toEnd(); }, [whole]);
  useEffect(() => {
    let rest = 0;
    const fn = () => {
      const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      // Said on the element itself: the day in sight shows while the messages move, with nothing drawn again.
      feed.current?.setAttribute("data-going", ""); clearTimeout(rest); rest = window.setTimeout(() => feed.current?.removeAttribute("data-going"), 1100);
      near.current = left < 220;
      resting.current = left < 60;
      setFar((f) => left > (f ? 140 : 320));
      setAway((a) => (left < 600 ? null : (a ?? Date.now())));
    };
    window.addEventListener("scroll", fn, { passive: true });
    return () => { window.removeEventListener("scroll", fn); clearTimeout(rest); };
  }, []);
  // Arriving from another page, the browser goes to the top once the page is in. Stay at the end until it's settled,
  // or at the first new message when there are more of them than fit.
  useEffect(() => {
    const t0 = performance.now();
    let id = requestAnimationFrame(function step() {
      near.current = true;
      toEnd();
      const top = document.getElementById("c-new")?.getBoundingClientRect().top ?? 999;
      if (top < 96) window.scrollBy({ top: top - 96, behavior: "instant" });
      if (performance.now() - t0 < 500) id = requestAnimationFrame(step);
    });
    const stop = () => cancelAnimationFrame(id);
    window.addEventListener("touchmove", stop, { passive: true, once: true });
    window.addEventListener("wheel", stop, { passive: true, once: true });
    return () => {
      stop();
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("wheel", stop);
    };
  }, []);
  // The keyboard: the newest message stays above it, and once it's put away the tabs come back.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    if (!typing) return noteHeight(view);
    const fn = () => { if (near.current) toEnd(); };
    view.addEventListener("resize", fn);
    // Never on a height that is still changing: that took the focus away while the keyboard was opening, and closed it again.
    const stop = onKeyboardGone(view, () => box.current?.blur());
    return () => { view.removeEventListener("resize", fn); stop(); };
  }, [typing]);
  // New messages keep the end in view, unless you've scrolled up to read.
  useLayoutEffect(() => {
    if (near.current || (last?.author === s.me && last?.waiting)) toEnd();
  }, [last?.id, last?.created_at, last?.author, last?.waiting, s.me, s.here.typing, reply?.id, edit?.p.id, pics.length]);
  // What grows after it came keeps the end in view too: an edit, a face put on it, the mark that it was read, a picture, the bar below.
  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    const eye = new ResizeObserver(() => { if (resting.current) toEnd(); });
    eye.observe(el);
    if (el.nextElementSibling) eye.observe(el.nextElementSibling);
    return () => eye.disconnect();
  }, []);
  // What is on the screen in front of me is read, and they can see that it is.
  const theirs = s.posts.findLast((p) => p.author !== s.me && p.author !== null && !p.waiting && !p.live)?.created_at;
  const lastAt = last?.created_at;
  useEffect(() => {
    const look = () => {
      if (document.visibilityState !== "visible") return;
      if (lastAt) markRead(lastAt);
      if (theirs) tellRead(theirs);
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [lastAt, theirs, s.online]);

  // Earlier messages come by themselves near the top, and what I was reading stays under my eyes.
  const older = useRef<HTMLButtonElement>(null);
  const keep = useRef<number | null>(null);
  const back = useCallback(() => {
    if (keep.current !== null) return;
    keep.current = document.documentElement.scrollHeight - window.scrollY;
    void loadOlder().then((there) => { if (!there) { setMore(false); keep.current = null; } }).catch(() => { keep.current = null; });
  }, []);
  const firstId = s.posts[0]?.id;
  useLayoutEffect(() => {
    if (keep.current === null) return;
    window.scrollTo({ top: document.documentElement.scrollHeight - keep.current, behavior: "instant" });
    keep.current = null;
  }, [firstId]);
  const long = whole && s.posts.length >= 80 && more;
  useEffect(() => {
    const el = older.current;
    if (!long || !el || !s.online) return;
    const eye = new IntersectionObserver(([e]) => e.isIntersecting && back(), { rootMargin: "300px 0px 0px" });
    // Not while the page is still finding its way to the end.
    const id = setTimeout(() => eye.observe(el), 900);
    return () => { clearTimeout(id); eye.disconnect(); };
  }, [long, back, firstId, s.online]);

  /** Goes to where something was said, and points at it. */
  const jump = useCallback(async (p: { id: string; created_at?: string }) => {
    const find = () => document.getElementById(`m-${p.id}`);
    if (!find()) {
      await loadAround(p.id, p.created_at).catch(() => {});
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    }
    const el = find();
    if (!el) return toast("", w("chat.far"));
    near.current = false;
    el.scrollIntoView({ block: "center", behavior: holdStill() || Math.abs(el.getBoundingClientRect().top) > 4000 ? "instant" : "smooth" });
    vibrate("tick");
    el.dataset.hit = "";
    clearTimeout(hitTimer.current);
    hitTimer.current = setTimeout(() => delete el.dataset.hit, 1800);
  }, [w]);
  // Sent here from a card about something said back then. Not before the page has found its way to the end (above).
  useEffect(() => {
    const to = takeJump();
    if (!to) return;
    const id = setTimeout(() => void jump(to), 640);
    return () => clearTimeout(id);
  }, [jump]);

  // The one at the top answers what comes in while the chat is open.
  const [opened, setOpened] = useState(0);
  useEffect(() => { setOpened(Date.now()); }, []);
  const heard = opened > 0 && last && Date.parse(last.created_at) > opened - 1500 ? last.id : undefined;
  const heardFrom = last?.author;
  useEffect(() => { if (heard && heardFrom !== s.me) vibrate("tick"); }, [heard, heardFrom, s.me]);

  const write = edit ? edit.text : text;
  const ready = edit ? !!edit.text.trim() : !!text.trim() || pics.length > 0;
  const focus = () => setTimeout(() => box.current?.focus({ preventScroll: true }), 30);
  const send = () => {
    if (!ready) return;
    vibrate("confirm");
    const body = write.trim();
    if (edit) {
      if (body !== edit.p.body) void editPost(edit.p.id, body);
      setEdit(null);
      return;
    }
    near.current = true;
    // Queue all photos atomically into IndexedDB before flushing so closing the tab never drops later shots.
    if (pics.length) {
      void postBatch(pics.map((x, i) => ({ kind: "photo", photo: x.blob, body: i ? undefined : body || undefined, meta: { w: x.w, h: x.h }, reply: i ? null : reply?.id })));
    } else void post({ kind: "text", body, ...(whisper ? { meta: { whisper: true } } : {}), reply: reply?.id });
    pics.forEach((x) => URL.revokeObjectURL(x.url));
    picsRef.current = [];
    setPics([]);
    setText("");
    setReply(null);
    setWhisper(false);
  };
  const addPic = async (blob: Blob) => {
    if (picsRef.current.length >= 10) return;
    const size = await createImageBitmap(blob).catch(() => null);
    const w = size?.width ?? 0, h = size?.height ?? 0;
    size?.close();
    if (!alive.current || picsRef.current.length >= 10) return;
    const item: Pic = { id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob), w, h };
    const next = [...picsRef.current, item];
    picsRef.current = next;
    vibrate("tick");
    setPics(next);
  };
  const dropPic = (x: Pic) => {
    vibrate("tick");
    URL.revokeObjectURL(x.url);
    const next = picsRef.current.filter((y) => y.id !== x.id);
    picsRef.current = next;
    setPics(next);
  };
  const face = (f: Face) => { near.current = true; void post({ kind: "sticker", meta: { face: f }, reply: reply?.id }); setReply(null); };
  const rec = useRecorder(us, (t) => {
    near.current = true;
    void post({ kind: "voice", photo: t.blob, meta: { secs: t.secs, bars: t.bars }, reply: reply?.id });
    setReply(null);
  });
  const playing = useVoice();
  const speaks = playing.on && s.posts.some((p) => p.id === playing.id && p.author !== s.me);
  // One after another when they were sent one after another.
  useEffect(() => {
    whenEnded((id) => {
      const { posts, me } = peekDuo();
      const i = posts.findIndex((p) => p.id === id), a = posts[i], b = posts[i + 1];
      if (b?.kind === "voice" && !b.gone_at && b.author === a.author && b.author !== me) void playVoice(b.id, b.photo);
    });
    return () => { whenEnded(null); stopVoice(); };
  }, []);
  // The faces I send most stand ready under my thumb; the usual ones fill up the rest.
  const quick = useMemo(() => {
    const counts = new Map<Face, number>();
    for (const p of s.posts) {
      if (p.kind === "sticker" && p.author === s.me && isFace(p.meta.face)) {
        counts.set(p.meta.face as Face, (counts.get(p.meta.face as Face) ?? 0) + 1);
      }
    }
    const often = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
    return [...new Set([...often.slice(0, 3), ...QUICK])].slice(0, 4);
  }, [s.posts, s.me]);
  // Telling them that something is being said, for as long as it is.
  const saying = rec.phase === "held" || rec.phase === "open";
  useEffect(() => {
    if (!saying) return;
    const tell = () => sendLive("typing", { doing: "voice" });
    tell();
    const id = setInterval(tell, 2500);
    return () => clearInterval(id);
  }, [saying]);
  const inGame = s.here.on && isKind(s.here.place) ? s.here.place : null;
  const status = s.here.typing ? wt(s.here.doing === "photo" ? "chat.sending" : s.here.doing === "voice" ? "chat.talking" : "chat.typing") : inGame ? w(`game.${inGame}`) : s.here.on ? w("chat.here") : us.them ? w("chat.seen", { when: when(us, us.them.seen_at) }) : "";
  const here = lastRead(s.posts, s.me, us.them);
  const missed = away === null ? 0 : s.posts.filter((p) => p.author !== s.me && !p.gone_at && Date.parse(p.created_at) > away).length;

  const line = (x: Row) => {
    const { p, more, prev, next } = x;
    return (
      <Line key={p.id} us={us} p={p} more={more} prev={prev} next={next} fresh={holds(x, newest)} theyAreHere={holds(x, here)}
        onMenu={(m) => { vibrate("confirm"); setMenu(m); }} onReply={() => { setEdit(null); setReply(p); focus(); }} onZoom={setZoom} onJump={(id) => void jump(peekDuo().posts.find((x) => x.id === id) ?? { id })} />
    );
  };

  return (
    <div className={`u u-chat ${typing ? "u-kb" : ""}`}>
      <header className={`u-chat-head ${theirRole === "bride" ? "u-sun" : "u-blue"}`}>
        <Bean role={theirRole} face={s.here.typing ? "look" : s.here.on ? "happy" : "calm"} size={64} bust touch talking={s.here.typing || speaks} act={heard ? { key: heard, do: heardFrom === s.me ? "nod" : "hop" } : undefined} />
        <button data-paper className="c-who" onClick={() => setOpen("room")}><h1 className="u-h" data-long={name.length > 5 || undefined}>{name}</h1><p data-here={s.here.on || undefined}>{status}</p></button>
        {inGame ? <button key="game" data-paper className="u-round c-look c-join u-pop" aria-label={w("chat.join")} onClick={() => { vibrate("tap"); openGame(inGame); router.push("/play"); }}><GameArt kind={inGame} size={30} /></button> : <>{s.here.on && <PulsePad us={us} />}<HereButtons us={us} hugOnly /></>}
        <button data-paper className="u-round c-look" aria-label={w("chat.search")} onClick={() => setOpen("room")}><Icon name="search" className="size-6" /></button>
      </header>
      {(() => {
        const pinned = s.posts.filter(isPinned).slice(-3).reverse();
        if (!pinned.length) return null;
        return (
          <div className="up-pin-bar" role="region" aria-label={us.lang === "ar" ? "الرسايل المثبتة" : "Pinned messages"}>
            {pinned.map((p) => (
              <div key={p.id} className="up-pin-item">
                <button type="button" data-paper className="u-grow" onClick={() => void jump(p)}>📌 <span dir="auto">{gist(us, p)}</span></button>
                <button type="button" data-paper aria-label={w("chat.remove")} onClick={() => { vibrate("off"); void pinPost(p.id, false); }}>×</button>
              </div>
            ))}
          </div>
        );
      })()}

      <div className="u-feed" ref={feed} aria-live="polite">
        {long && <button ref={older} data-paper className="u-btn u-btn-soft u-btn-sm" style={{ alignSelf: "center" }} onClick={back}>{w("chat.older")}</button>}
        {!s.posts.length && (
          <div style={{ margin: "auto", display: "grid", justifyItems: "center", gap: 14, paddingBlock: 48 }}><Bean role={theirRole} face="look" size={132} touch act={{ key: 1, do: "wave" }} /><p className="u-h2">{w("chat.empty")}</p></div>
        )}
        {byDay(rows, skip).map((d) => { const bloom = s.blooms.find((b) => b.day === d.day); return <section key={d.day} className="c-sec"><DayMark us={us} day={d.day} bloom={bloom} />{d.rows.map((x) => line(x))}</section>; })}
        {s.here.typing && <div className="c-talk u-live" data-role={theirRole} data-doing={s.here.doing}><Bean role={theirRole} face="look" size={48} bust talking /><span>{s.here.doing === "photo" ? <Icon name="camera" className="size-6" /> : [0, 1, 2, ...(s.here.doing === "voice" ? [3, 4] : [])].map((i) => <i key={i} />)}</span></div>}
      </div>

      {/* A tap on a button here must not take the keyboard away first: the line would move and the tap land beside it. */}
      <div className="c-foot" data-far={(far && !typing) || undefined} onPointerDown={(e) => { if ((e.target as Element).closest("button:not(.v-mic)")) e.preventDefault(); }}>
      {away !== null && <button data-paper className="c-down u-pop" aria-label={w("chat.down")} onClick={() => { vibrate("tap"); near.current = true; toEnd(holdStill() ? "instant" : "smooth"); }}><Icon name="down" className="size-6" />{missed > 0 && <b className="u-num">{missed}</b>}</button>}
      {!typing && !write && !rec.busy && !reply && !edit && !pics.length && (
        <div className="c-quick">
          {quick.map((f) => <button key={f} data-paper aria-label={f} onClick={() => { vibrate("tap"); face(f); }}><Bean role={us.myRole} face={f} size={50} bust /></button>)}
          <button data-paper className="c-all c-emo-all" aria-label={w("chat.emoji")} onClick={() => setOpen("emoji")}>😊</button>
          <button data-paper className="c-all" aria-label={w("chat.stickers")} onClick={() => setOpen("stickers")}><Icon name="smile" className="size-6" /></button>
        </div>
      )}
      <div className="u-compose">
        {rec.busy ? <RecordBar us={us} rec={rec} /> : (
        <div className="u-grow u-write">
          {edit ? (
            <div key="edit" className="u-note u-mist c-reply"><Icon name="pen" className="size-5" /><span className="u-grow c-one">{w("chat.editing")}</span><button data-paper aria-label={w("cancel")} onClick={() => setEdit(null)}><Icon name="close" className="size-5" /></button></div>
          ) : reply && (
            <div key={reply.id} className="u-note u-mist c-reply"><Icon name="reply" className="size-5" /><span className="u-grow c-one" dir="auto">{gist(us, reply)}</span><button data-paper aria-label={w("cancel")} onClick={() => setReply(null)}><Icon name="close" className="size-5" /></button></div>
          )}
          {!edit && pics.length > 0 && (
            <div className="c-pics">{pics.map((x) => (
              // A picture that is still only on this phone.
              // eslint-disable-next-line @next/next/no-img-element
              <span key={x.id} className="u-pop"><img src={x.url} alt="" /><button data-paper aria-label={w("chat.remove")} onClick={() => dropPic(x)}><Icon name="close" className="size-4" /></button></span>
            ))}</div>
          )}
          {whisper && !edit && (
            <div className="u-note u-mist c-reply"><Icon name="eye" className="size-5" /><span className="u-grow c-one">{us.lang === "ar" ? "همسة (تنفتح بضغطة)" : "Whisper (tap to reveal)"}</span><button data-paper aria-label={w("cancel")} onClick={() => setWhisper(false)}><Icon name="close" className="size-5" /></button></div>
          )}
          <div className="c-type">
            <textarea
              ref={box} className="u-field" rows={1} maxLength={2000} value={write} placeholder={w(pics.length && !edit ? "chat.caption" : "chat.write")} aria-label={w("chat.write")} dir={write ? "auto" : undefined}
              onFocus={() => { clearTimeout(left.current); setTyping(true); }} onBlur={() => { clearTimeout(left.current); left.current = setTimeout(() => setTyping(false), 120); }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && ready) {
                  e.preventDefault();
                  send();
                } else if (e.key === "Escape") {
                  if (edit) { e.preventDefault(); setEdit(null); }
                  else if (reply) { e.preventDefault(); setReply(null); }
                  else if (whisper) { e.preventDefault(); setWhisper(false); }
                }
              }}
              onPaste={(e) => {
                const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
                if (!files.length || edit) return;
                e.preventDefault();
                void import("@/lib/photos").then(async ({ shrink }) => { for (const f of files) await addPic(await shrink(f)); }).catch(() => {});
              }}
              onChange={(e) => {
                if (edit) return setEdit({ ...edit, text: e.target.value });
                setText(e.target.value);
                if (Date.now() - typed.current > 2000) { typed.current = Date.now(); sendLive("typing"); }
              }}
            />
            {!write && !edit && <PickPhoto many className="u-in u-in-2" label={w("chat.camera")} onPick={(b) => void addPic(b)}><Icon name="camera" className="size-6" /></PickPhoto>}
            {!write && !edit && <button data-paper className="u-in" aria-label={w("chat.plus")} onClick={() => setOpen("plus")}><Icon name="plus" className="size-6" /></button>}
          </div>
          {composerCounterText(write.length) && (
            <small className="u-num u-quiet" dir="ltr" style={{ alignSelf: "flex-end", paddingInline: 10 }}>
              {composerCounterText(write.length)}
            </small>
          )}
        </div>
        )}
        {(ready || edit) && !rec.busy
          ? <button key="send" data-paper className="u-round u-go c-send" disabled={!ready} aria-label={w(edit ? "save" : "send")} onClick={send} onContextMenu={(e) => { e.preventDefault(); setOpen("plus"); }}><Icon name={edit ? "check" : "send"} className="size-6" /></button>
          : <button key="mic" data-firm className="u-round u-go v-mic" data-on={rec.phase} aria-label={w(rec.phase === "open" || rec.phase === "ready" ? "send" : "voice.rec")} style={rec.slide ? { translate: `${rec.slide * (us.dir === "rtl" ? 1 : -1)}px 0` } : undefined} {...rec.button}><Icon name={rec.phase === "open" || rec.phase === "ready" ? "send" : "mic"} className="size-7" /></button>}
      </div>

      </div>

      {(open === "stickers" || open === "emoji") && (
        <Pan onClose={() => setOpen(null)}>
          <div
            className="w-tabs"
            role="tablist"
            onKeyDown={(e) => {
              const next = nextTabId(["stickers", "emoji"] as const, open, e.key, us.dir === "rtl");
              if (!next) return;
              e.preventDefault();
              vibrate("tick");
              setOpen(next);
              e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus();
            }}
          >
            {(["stickers", "emoji"] as const).map((k) => <button key={k} data-tab={k} data-paper role="tab" aria-selected={open === k} onClick={() => { vibrate("tick"); setOpen(k); }}>{w(`chat.${k}`)}</button>)}
          </div>
          {open === "emoji" && <><EmojiPad us={us} onPick={(e) => (edit ? setEdit({ ...edit, text: edit.text + e }) : setText(text + e))} />
            <div className="e-write"><p dir="auto" data-empty={!write || undefined}>{write || w("chat.write")}</p><button data-paper className="u-round" aria-label={w("chat.remove")} disabled={!write} onClick={() => { const cut = cutLast(write); vibrate("tick"); if (edit) setEdit({ ...edit, text: cut }); else setText(cut); }}><Icon name="undo" className="size-6" /></button><button data-paper className="u-round u-go" aria-label={w("send")} disabled={!ready} onClick={() => { send(); setOpen(null); }}><Icon name="send" className="size-6" /></button></div></>}
          {open === "stickers" && <div className="u-stickers">
            {FACES.map((f) => <button key={f} data-paper aria-label={f} onClick={() => { vibrate("tap"); face(f); setOpen(null); }}><Bean role={us.myRole} face={f} size={76} bust /></button>)}
          </div>}
        </Pan>
      )}
      {open === "plus" && <Plus us={us} draft={text} whisper={whisper} onWhisper={() => setWhisper((v) => !v)} onClose={() => setOpen(null)} onPick={(b) => void addPic(b)} onFaces={() => setOpen("stickers")} />}
      {open === "room" && <Room us={us} onClose={() => setOpen(null)} onJump={(p) => { setOpen(null); clearTimeout(jumpTimer.current); jumpTimer.current = setTimeout(() => void jump(p), 60); }} />}
      {menu && <Menu us={us} p={menu} quick={quick} onClose={() => setMenu(null)} onReply={() => { setEdit(null); setReply(menu); focus(); }} onEdit={() => { setEdit({ p: menu, text: menu.body ?? "" }); focus(); }} />}
      {zoom && <Viewer us={us} all={s.posts} at={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}
