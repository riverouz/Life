"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { closeAll, layerCount, shellBack } from "@/lib/back";
import { peekGame, peekOver } from "@/lib/duo/overlay";
import { holdHug, letGo, putHandUp, useMeet } from "@/lib/duo/meet";
import type { Post } from "@/lib/duo/types";
import { Bean, isFace } from "./Bean";
import { Icon } from "../Icon";
import { Answer } from "./chat/Answer";
import { HAND, HEART } from "./Meet";
import { vibrate } from "../ui";
import { useUs } from "./useUs";

/** What they send that is worth a word on top of another screen. */
const tells = (p: Post, me: string | null) => p.author !== me && !p.gone_at && ["text", "photo", "sticker", "voice"].includes(p.kind) && !p.meta.night;
/** From that message on. By its id: the time on it changes once the server's own copy takes the place of the live one. */
const since = (posts: readonly Post[], id: string) => {
  const idx = posts.findIndex((p) => p.id === id);
  return idx < 0 ? [] : posts.slice(idx);
};
/** At a game, where a message is answered on the spot instead of leading away. */
const atGame = (path: string) => (path === "/play" && peekGame() !== null) || peekOver()?.k === "cake";

/** A message that arrives while Life is open somewhere else than the chat: their face and their words, for a moment. */
export function News() {
  const us = useUs();
  const { s, w, name, theirRole } = us;
  const path = usePathname();
  const router = useRouter();
  const [post, setPost] = useState<Post | null>(null);
  const seen = useRef<string | null>(null);
  const told = useRef("");
  const last = s.posts.filter((p) => tells(p, s.me)).at(-1);
  // The first message being answered over a game. What comes after it joins it there.
  const [answer, setAnswer] = useState<string | null>(null);

  useEffect(() => {
    if (s.phase !== "paired" || !s.online) return;
    const at = last?.created_at ?? "";
    // What was already there when Life opened is on Home and on the chat tab; only what comes in now is news.
    if (seen.current === null || !last || at <= seen.current) {
      if (seen.current === null || at > seen.current) seen.current = at;
      return;
    }
    seen.current = at;
    // It came straight from their phone a moment ago, and this is the server's own copy of it.
    if (told.current === last.id) return;
    told.current = last.id;
    const chatting = path === "/chat" && layerCount() === 0;
    const onHome = path === "/" && layerCount() === 0 && window.scrollY < 240;
    if (chatting || onHome || document.visibilityState !== "visible") return;
    if (answer) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPost(last);
  }, [last, path, s.phase, s.online, answer]);
  useEffect(() => {
    if (!post) return;
    const id = setTimeout(() => setPost(null), atGame(path) ? 7000 : 5000);
    return () => clearTimeout(id);
  }, [post, path]);

  // A hand up or a hug, while I'm somewhere else in Life than Home. A tap gives it back.
  const meet = useMeet();
  const [t, setT] = useState(0);
  const hugTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const navTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { const id = setTimeout(() => setT(Date.now()), 0); return () => clearTimeout(id); }, [meet, path]);
  useEffect(() => () => {
    clearTimeout(navTimer.current);
    if (hugTimer.current) {
      clearTimeout(hugTimer.current);
      hugTimer.current = undefined;
      letGo();
    }
  }, []);
  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPost(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [post]);
  const away = t > 0 && (path !== "/" || layerCount() > 0), hand = away && meet.theirs > t, hug = away && meet.hugThem > t;
  const buzz = hand || hug;
  useEffect(() => { if (buzz) vibrate("tap"); }, [buzz]);
  const toChat = () => {
    setPost(null);
    setAnswer(null);
    if (path === "/chat") return closeAll();
    const open = layerCount();
    closeAll();
    clearTimeout(navTimer.current);
    navTimer.current = setTimeout(() => router.push("/chat"), open && !shellBack() ? 350 : 0);
  };
  if (answer && s.phase === "paired") return <Answer us={us} posts={since(s.posts, answer).filter((p) => tells(p, s.me))} onChat={toChat} onClose={() => setAnswer(null)} />;
  if ((hand || hug) && s.phase === "paired") return (
    <div className="u u-news" aria-live="polite">
      <button type="button" key={hand ? "hand" : "hug"} data-paper className="u-pop u-live" onClick={() => { vibrate("done"); if (hand) putHandUp(); else { clearTimeout(hugTimer.current); holdHug(); hugTimer.current = setTimeout(() => { hugTimer.current = undefined; letGo(); }, 1500); } }}>
        <Bean role={theirRole} face={hand ? "laugh" : "love"} size={48} bust />
        <span className="u-grow"><b>{us.wt(hand ? "meet.up" : "meet.hugs")}</b></span>
        <span className="mt-back">{hand ? HAND : HEART}</span>
      </button>
    </div>
  );
  if (!post) return null;
  const face = post.meta.face, inGame = atGame(path);
  return (
    <div className="u u-news" aria-live="polite">
      <button type="button" key={post.id} data-paper className="u-pop" onClick={() => { if (!inGame) return toChat(); vibrate("tap"); setAnswer(post.id); setPost(null); }}>
        <Bean role={theirRole} face={isFace(face) ? face : "happy"} size={48} bust />
        <span className="u-grow"><b>{name}</b><span dir="auto">{post.body || w(post.kind === "photo" ? "chat.photo" : post.kind === "voice" ? "voice" : "chat.stickers")}</span></span>
        {inGame && <Icon name="reply" className="size-6" />}
      </button>
    </div>
  );
}
