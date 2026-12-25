"use client";
import { useEffect, useMemo, useState } from "react";
import { cardsLeft, MOST } from "@/lib/duo/games/photoCards";
import { PAIRS } from "@/lib/duo/games/pairs";
import { rpc } from "@/lib/duo/client";
import { later, peekDuo, pickPosts, refresh, showAtOnce, upload } from "@/lib/duo/store";
import type { Card, Post, Role } from "@/lib/duo/types";
import { countWords } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Over, PickPhoto } from "../parts";
import type { Us } from "../useUs";
import { useThumbs } from "./boards";

/** One photo that is a card, or could be one. */
type Tile = { id: string; path: string; chat: boolean };

/**
 * The photos for Pairs, one set for both: a tap on a photo from their chat makes it a card, another tap takes it out,
 * and more come from the phone. Each card wears the colour of whoever picked it.
 */
export function Pics({ us, close }: { us: Us; close: () => void }) {
  const { s, w, wt, name, lang, me } = us;
  const cards = useMemo(() => cardsLeft(s.cards, s.posts), [s.cards, s.posts]);
  const [chat, setChat] = useState<Post[] | null>(null);
  // Nothing changes its place or goes away while this is open, so a slip of the finger is one more tap.
  const [stay, setStay] = useState<Tile[]>(() => cards.map((c) => ({ id: c.id, path: c.photo, chat: c.chat })));
  /** From the phone, on their way: shown at once. */
  const [going, setGoing] = useState<{ id: string; url: string }[]>([]);
  useEffect(() => {
    let on = true;
    refresh(["cards"], 0);
    const here = () => peekDuo().posts.filter((p) => p.kind === "photo" && !p.gone_at && !p.waiting).reverse();
    void pickPosts("photo", 90).then((l) => on && setChat(l)).catch(() => on && setChat(here()));
    return () => { on = false; };
  }, []);
  const news = cards.filter((c) => !stay.some((t) => t.id === c.id) && !going.some((x) => x.id === c.id));
  if (news.length) setStay([...news.map((c) => ({ id: c.id, path: c.photo, chat: c.chat })), ...stay]);
  const gone = new Set(s.posts.filter((p) => p.gone_at).map((p) => p.id));
  const tiles: Tile[] = [...stay.filter((t) => !t.chat || !gone.has(t.id)), ...(chat ?? []).filter((p) => p.photo && !p.photo.startsWith("local:") && !gone.has(p.id) && !stay.some((t) => t.id === p.id)).map((p) => ({ id: p.id, path: p.photo!, chat: true }))];
  const thumbs = useThumbs(tiles.map((t) => t.path));
  const roleOf = (c: Card): Role => (c.seat === me?.seat ? us.myRole : us.theirRole);
  const full = () => { if (cards.length < MOST) return false; vibrate("warn"); toast("", w("pairs.full")); return true; };
  const put = (t: Tile, on: boolean) => {
    if (on && full()) return;
    vibrate(on ? "on" : "off");
    void later("card_put", { p_id: t.id, p_on: on }, ["cards"], ({ cards: was }) => {
      const rest = was.filter((c) => c.id !== t.id);
      return { cards: on ? [{ id: t.id, seat: me?.seat ?? 0, photo: t.path, chat: t.chat, at: new Date().toISOString() }, ...rest] : rest };
    });
  };
  const add = async (blob: Blob) => {
    if (full()) return;
    const id = crypto.randomUUID(), url = URL.createObjectURL(blob);
    setGoing((g) => [{ id, url }, ...g]);
    const ok = await us.tryIt(async () => {
      const photo = await upload(blob, id);
      await rpc("card_put", { p_id: id, p_on: true, p_photo: photo });
      showAtOnce({ cards: [{ id, seat: me?.seat ?? 0, photo, chat: false, at: new Date().toISOString() }, ...peekDuo().cards.filter((c) => c.id !== id)] });
    });
    if (ok) vibrate("confirm");
    setGoing((g) => g.filter((x) => x.id !== id));
    refresh(["cards"], 0);
  };
  const n = cards.length;
  return (
    <Over title={w("pairs.photos")} tone="x-pics-over" onClose={close}>
      <div className="x-count"><b className="u-big u-num">{n}</b><p>{n >= PAIRS ? w("pairs.enough") : countWords(w("pairs.few", { n: PAIRS - n }), lang)}</p></div>
      <div className="x-pics">
        <PickPhoto many className="x-more" onPick={(b) => void add(b)}><Icon name="plus" className="size-8" /><span>{w("pairs.phone")}</span></PickPhoto>
        {/* eslint-disable-next-line @next/next/no-img-element -- a photo picked a moment ago */}
        {going.map((x) => <span key={x.id} className="x-going"><img src={x.url} alt="" /></span>)}
        {tiles.map((t) => {
          const c = cards.find((x) => x.id === t.id), url = thumbs.get(t.path);
          if (url === null && !c) return null;
          const who = c && (c.seat === me?.seat ? w("pairs.mine") : wt("pairs.by", { name }));
          return (
            <button key={t.id} aria-pressed={!!c} aria-label={who ?? w("chat.photo")} data-role={c && roleOf(c)} onClick={() => put(t, !c)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- from this phone's own store */}
              {url && <img src={url} alt="" draggable={false} />}
              {c && <i className="u-pop u-live"><Icon name="check" className="size-5" /></i>}
            </button>
          );
        })}
      </div>
    </Over>
  );
}
