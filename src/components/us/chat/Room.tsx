"use client";
import { useEffect, useState } from "react";
import { findIn, likeOf } from "@/lib/duo/chat";
import { isLinkPost } from "@/lib/duo/chatExtras";
import { pickPosts } from "@/lib/duo/store";
import type { Post } from "@/lib/duo/types";
import { Icon } from "../../Icon";
import { Bean, isFace } from "../Bean";
import { Over, Photo } from "../parts";
import type { Us } from "../useUs";
import { vibrate } from "../../ui";
import { NumsArt } from "../onward/art";
import { Numbers } from "../onward/Numbers";
import { gist, when } from "./Line";
import { Viewer } from "./Viewer";

type Tab = "kept" | "photos" | "voice" | "links";

function usePicked(key: string, here: () => Post[], find: () => Promise<Post[]>, wait = 0): { posts: Post[]; busy: boolean } {
  const [got, setGot] = useState<{ key: string; posts: Post[] } | null>(null);
  useEffect(() => {
    let on = true;
    const id = setTimeout(() => void find().then((posts) => on && setGot({ key, posts })).catch(() => on && setGot({ key, posts: here() })), wait);
    return () => { on = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return got?.key === key ? { posts: got.posts, busy: false } : { posts: here(), busy: true };
}

/** Room 2.0: search, Kept, Photos with pagination, Voice, Links, and Jump to Date. */
export function Room({ us, onClose, onJump }: { us: Us; onClose: () => void; onJump: (p: Post) => void }) {
  const { s, w, name, lang } = us;
  const ar = lang === "ar";
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("kept");
  const [photoLimit, setPhotoLimit] = useState(90);
  const [zoom, setZoom] = useState<Post | null>(null);
  const [nums, setNums] = useState(false);
  const want = q.trim();
  const mine = (f: (p: Post) => boolean) => () => s.posts.filter((p) => !p.gone_at && f(p)).reverse();
  const moved = s.posts.filter((p) => p.meta.kept).length;
  const kept = usePicked(`kept ${moved}`, mine((p) => !!p.meta.kept), () => pickPosts("kept"));
  const photos = usePicked(`photo ${photoLimit}`, mine((p) => p.kind === "photo"), () => pickPosts("photo", photoLimit));
  const voices = s.posts.filter((p) => !p.gone_at && p.kind === "voice").reverse();
  const links = s.posts.filter(isLinkPost).reverse();
  const fits = (p: Post) => !!p.body && !!findIn(p.body, want);
  const found = usePicked(`find ${want}`, want.length > 1 ? mine(fits) : () => [], async () => (want.length > 1 ? (await pickPosts({ like: likeOf(want) }, 120)).filter(fits) : []), 260);

  const jumpToDate = (day: string) => {
    const hit = s.posts.find((p) => !p.gone_at && p.created_at.slice(0, 10) >= day);
    if (hit) onJump(hit);
    else if (s.posts.length) onJump(s.posts[0]);
  };

  const row = (p: Post, part?: [number, number] | null) => {
    const who = s.members.find((m) => m.user_id === p.author), text = gist(us, p);
    const from = part && part[0] > 40 ? part[0] - 24 : 0;
    return (
      <button key={p.id} className="c-row" onClick={() => onJump(p)}>
        <Bean role={who?.role ?? us.theirRole} face={isFace(p.meta.face) ? p.meta.face : "calm"} size={44} bust />
        <span className="u-grow">
          <small>{p.author === s.me ? w("you") : name}<span className="u-num">{when(us, p.created_at)}</span></small>
          <span className="c-said" dir="auto">{part ? <>{from > 0 && "…"}{text.slice(from, part[0])}<mark>{text.slice(part[0], part[1])}</mark>{text.slice(part[1])}</> : text}</span>
        </span>
        {p.kind === "photo" && <Photo path={p.photo} />}
      </button>
    );
  };

  return (
    <Over title={name} onClose={onClose}>
      <div className="c-room">
        <label className="c-find"><Icon name="search" className="size-6" /><input type="search" enterKeyHint="search" value={q} dir={q ? "auto" : undefined} placeholder={w("chat.search")} aria-label={w("chat.search")} onChange={(e) => setQ(e.target.value)} />
          {q && <button aria-label={w("cancel")} onClick={() => setQ("")}><Icon name="close" className="size-5" /></button>}</label>
        {want.length > 1 ? (
          <section aria-busy={found.busy}>
            {found.posts.map((p) => row(p, findIn(p.body ?? "", want)))}
            {!found.posts.length && !found.busy && <div className="c-nil"><Bean role={us.myRole} face="look" size={112} touch /><p className="u-h2">{w("chat.none")}</p></div>}
          </section>
        ) : (
          <>
            <button className="nm-door u-coral" onClick={() => { vibrate("tap"); setNums(true); }}><NumsArt size={44} /><b className="u-grow">{w("nums")}</b><Icon name="chevronRight" className="size-6" /></button>
            <label className="c-find" style={{ marginTop: 6 }}>
              <Icon name="calendar" className="size-5" />
              <input type="date" aria-label={ar ? "اذهب إلى تاريخ" : "Jump to date"} onChange={(e) => e.target.value && jumpToDate(e.target.value)} />
            </label>
            <div className="up-qchips" role="tablist" style={{ marginBlock: 8 }}>
              {([["kept", w("chat.kept")], ["photos", w("chat.photos")], ["voice", w("voice")], ["links", ar ? "روابط" : "Links"]] as const).map(([k, lbl]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} style={tab === k ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { vibrate("tick"); setTab(k); }}>{lbl}</button>
              ))}
            </div>
            {tab === "kept" && (
              <section>{kept.posts.length ? kept.posts.map((p) => row(p)) : <p className="u-quiet c-hint"><Icon name="star" className="size-6" />{w("chat.keptnone")}</p>}</section>
            )}
            {tab === "photos" && (
              <section>
                <div className="c-grid">{photos.posts.map((p) => <button key={p.id} aria-label={`${w("chat.photo")}, ${when(us, p.created_at)}`} onClick={() => setZoom(p)}><Photo path={p.photo} /></button>)}</div>
                {photos.posts.length >= photoLimit && (
                  <button className="u-btn u-btn-soft u-btn-sm" style={{ marginTop: 12, width: "100%" }} onClick={() => setPhotoLimit((n) => n + 90)}>{ar ? "تحميل المزيد" : "Load more"}</button>
                )}
              </section>
            )}
            {tab === "voice" && (
              <section>{voices.length ? voices.map((p) => row(p)) : <p className="u-quiet c-hint">{ar ? "ماكو بصمات بعد" : "No voice notes yet"}</p>}</section>
            )}
            {tab === "links" && (
              <section>{links.length ? links.map((p) => row(p)) : <p className="u-quiet c-hint">{ar ? "ماكو روابط بعد" : "No links yet"}</p>}</section>
            )}
          </>
        )}
      </div>
      {zoom && <Viewer us={us} all={[...photos.posts].reverse()} at={zoom} onClose={() => setZoom(null)} onShow={onJump} />}
      {nums && <Numbers key="nums" us={us} close={() => setNums(false)} />}
    </Over>
  );
}
