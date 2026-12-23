"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { closeAll, layerCount, shellBack } from "@/lib/back";
import type { Post } from "@/lib/duo/types";
import { Bean, isFace } from "./Bean";
import { useUs } from "./useUs";

/** A message that arrives while Life is open somewhere else than the chat: their face and their words, for a moment. */
export function News() {
  const us = useUs();
  const { s, w, name, theirRole } = us;
  const path = usePathname();
  const router = useRouter();
  const [post, setPost] = useState<Post | null>(null);
  const seen = useRef<string | null>(null);
  const last = s.posts.filter((p) => p.author !== s.me && !p.gone_at && ["text", "photo", "sticker", "voice"].includes(p.kind)).at(-1);

  useEffect(() => {
    if (s.phase !== "paired" || !s.online) return;
    const at = last?.created_at ?? "";
    // What was already there when Life opened is on Home and on the chat tab; only what comes in now is news.
    if (seen.current === null || !last || at <= seen.current) {
      if (seen.current === null || at > seen.current) seen.current = at;
      return;
    }
    seen.current = at;
    const chatting = path === "/chat" && layerCount() === 0;
    const onHome = path === "/" && layerCount() === 0 && window.scrollY < 240;
    if (chatting || onHome || document.visibilityState !== "visible") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPost(last);
  }, [last, path, s.phase, s.online]);
  useEffect(() => {
    if (!post) return;
    const id = setTimeout(() => setPost(null), 5000);
    return () => clearTimeout(id);
  }, [post]);

  if (!post) return null;
  const face = post.meta.face;
  return (
    <div className="u u-news" aria-live="polite">
      <button key={post.id} className="u-pop" onClick={() => {
        setPost(null);
        if (path === "/chat") return closeAll();
        const open = layerCount();
        closeAll();
        setTimeout(() => router.push("/chat"), open && !shellBack() ? 350 : 0);
      }}>
        <Bean role={theirRole} face={isFace(face) ? face : "happy"} size={48} bust />
        <span className="u-grow"><b>{name}</b><span dir="auto">{post.body || w(post.kind === "photo" ? "chat.photo" : post.kind === "voice" ? "voice" : "chat.stickers")}</span></span>
      </button>
    </div>
  );
}
