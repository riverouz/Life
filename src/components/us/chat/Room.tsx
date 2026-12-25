"use client";
import { useEffect, useState } from "react";
import { findIn, likeOf } from "@/lib/duo/chat";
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

/** What `find` gave last, and what to show until the first answer: what is on this phone. */
function usePicked(key: string, here: () => Post[], find: () => Promise<Post[]>, wait = 0): { posts: Post[]; busy: boolean } {
  const [got, setGot] = useState<{ key: string; posts: Post[] } | null>(null);
  useEffect(() => {
    let on = true;
    const id = setTimeout(() => void find().then((posts) => on && setGot({ key, posts })).catch(() => on && setGot({ key, posts: here() })), wait);
    return () => { on = false; clearTimeout(id); };
    // The key says everything there is to say about both functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return got?.key === key ? { posts: got.posts, busy: false } : { posts: here(), busy: true };
}

/** Everything the two ever said, to look through: by words, by photo, and what they kept. */
export function Room({ us, onClose, onJump }: { us: Us; onClose: () => void; onJump: (p: Post) => void }) {
  const { s, w, name } = us;
  const [q, setQ] = useState("");
  const [zoom, setZoom] = useState<Post | null>(null);
  const [nums, setNums] = useState(false);
  const want = q.trim();
  const mine = (f: (p: Post) => boolean) => () => s.posts.filter((p) => !p.gone_at && f(p)).reverse();
  const moved = s.posts.filter((p) => p.meta.kept).length;
  const kept = usePicked(`kept ${moved}`, mine((p) => !!p.meta.kept), () => pickPosts("kept"));
  const photos = usePicked("photo", mine((p) => p.kind === "photo"), () => pickPosts("photo", 90));
  const fits = (p: Post) => !!p.body && !!findIn(p.body, want);
  const found = usePicked(`find ${want}`, want.length > 1 ? mine(fits) : () => [], async () => (want.length > 1 ? (await pickPosts({ like: likeOf(want) }, 120)).filter(fits) : []), 260);
  const row = (p: Post, part?: [number, number] | null) => {
    const who = s.members.find((m) => m.user_id === p.author), text = gist(us, p);
    // A long message is shown from just before the word that was looked for.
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
            <section>
              <h2 className="u-h2">{w("chat.kept")}</h2>
              {kept.posts.length ? kept.posts.map((p) => row(p)) : <p className="u-quiet c-hint"><Icon name="star" className="size-6" />{w("chat.keptnone")}</p>}
            </section>
            {photos.posts.length > 0 && (
              <section>
                <h2 className="u-h2">{w("chat.photos")}</h2>
                <div className="c-grid">{photos.posts.map((p) => <button key={p.id} aria-label={`${w("chat.photo")}, ${when(us, p.created_at)}`} onClick={() => setZoom(p)}><Photo path={p.photo} /></button>)}</div>
              </section>
            )}
          </>
        )}
      </div>
      {zoom && <Viewer us={us} all={[...photos.posts].reverse()} at={zoom} onClose={() => setZoom(null)} onShow={onJump} />}
      {nums && <Numbers key="nums" us={us} close={() => setNums(false)} />}
    </Over>
  );
}
