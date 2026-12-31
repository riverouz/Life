"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { numberShows } from "@/lib/i18n";
import { DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { albumDays, allRead, bestDays, olderAlbum, openAlbum, useMore, type AlbumDay, type Answer, type ChatPhoto, type Drawing, type Meal } from "@/lib/duo/album";
import { rpc } from "@/lib/duo/client";
import { countForm } from "@/lib/duo/copy";
import { recapWeek } from "@/lib/duo/garden";
import { stampsOf } from "@/lib/duo/stamps";
import { refresh, showAtOnce } from "@/lib/duo/store";
import { show } from "@/lib/duo/overlay";
import { questionFor, questionText } from "@/lib/duo/questions";
import type { Goal, Part, Role } from "@/lib/duo/types";
import { usePrefs, useSettings } from "@/lib/hooks";
import { storyWeekDay, weekStartOf } from "@/lib/insights";
import { tellId } from "@/lib/weekStory";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import { Bean } from "./Bean";
import { Book } from "./Book";
import { DayPage, Heart, Lines, PicsAsk, PicsRow, worthABook } from "./Day";
import { DayFlower, Meadow } from "./Garden";
import { Months } from "./Months";
import { Strokes } from "./games/Draw";
import { Count, Over, Photo } from "./parts";
import { OldPlates } from "./Plates";
import { StampArt, StampLine, StampPage, StampRow } from "./Stamp";
import type { Us } from "./useUs";

export type AlbumFilter = "all" | "meals" | "draws" | "photos" | "answers";
export function filterAlbumDays(days: readonly AlbumDay[], filter: AlbumFilter): AlbumDay[] {
  if (filter === "all") return [...days];
  return days.filter((d) => {
    if (filter === "meals") return d.meals.length > 0;
    if (filter === "draws") return d.drawings.length > 0;
    if (filter === "photos") return d.photos.length > 0;
    return !!d.answer;
  });
}

/** Everything the two have opened so far, newest day first. */
export function useAlbum(us: Us): AlbumDay[] {
  const { s } = us;
  const more = useMore();
  const tz = useSettings()?.timezone ?? DEFAULT_TZ;
  const couple = s.couple?.id;
  const joined = new Set(s.chatYes).size === 2;
  const moved = s.seals.length + s.games.length + (joined ? 1000 + s.posts.filter((p) => p.kind === "photo" && !p.gone_at && !p.waiting).length : 0);
  useEffect(() => {
    if (couple) void openAlbum();
  }, [couple, moved]);
  return useMemo(() => {
    const out = new Set([...s.albumOut, ...s.posts.filter((p) => p.gone_at).map((p) => p.id)]);
    return albumDays([...s.reveals, ...more.reveals], [...s.parts, ...more.parts], more.drawings, tz, { chat: joined ? more.chat.filter((p) => !out.has(p.id)) : [], marks: s.marks, stamps: stampsOf(s.goals, tz) });
  }, [s.reveals, s.parts, s.albumOut, s.posts, s.marks, s.goals, joined, more, tz]);
}

export const theirsFirst = (us: Us, parts: Part[]) => [parts.find((p) => p.user_id !== us.s.me), parts.find((p) => p.user_id === us.s.me)] as const;
export const roleOf = (us: Us, user: string | undefined): Role => us.s.members.find((m) => m.user_id === user)?.role ?? us.theirRole;
export const wordOf = (us: Us, d: Drawing) => d.word.split("|")[us.lang === "ar" ? 1 : 0] ?? d.word;

/** English only tells one from many. */
export const enForm = (n: number, lang: string) => (lang === "en" ? (n === 1 ? "one" : "many") : countForm(n));

export type Look = { k: "meal"; it: Meal } | { k: "draw"; it: Drawing } | { k: "pic"; it: ChatPhoto } | { k: "stamp"; it: Goal };

/** The newest day in full, then the best ones, then every month as a calendar of pictures. */
export function Album({ us, close }: { us: Us; close: () => void }) {
  const { w, lang, today, s } = us;
  const days = useAlbum(us);
  const more = useMore();
  const [look, setLook] = useState<Look | null>(null);
  const [day, setDay] = useState<Day | null>(null);
  const [book, setBook] = useState(false);
  const [filter, setFilter] = useState<AlbumFilter>("all");
  const foot = useRef<HTMLDivElement>(null);
  const end = allRead(more);
  useEffect(() => {
    const el = foot.current;
    if (!el || end || !more.ready) return;
    const eye = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && void olderAlbum(), { rootMargin: "600px" });
    eye.observe(el);
    return () => eye.disconnect();
  }, [end, more.ready, days.length]);
  const n = s.blooms.length;
  const filtered = useMemo(() => filterAlbumDays(days, filter), [days, filter]);
  const best = bestDays(filtered);
  const newest = filtered[0], bloom = newest && s.blooms.find((b) => b.day === newest.day);
  const filters: { id: AlbumFilter; label: string }[] = [
    { id: "all", label: lang === "ar" ? "الكل" : "All" },
    { id: "meals", label: lang === "ar" ? "🍽️ أكلات" : "🍽️ Meals" },
    { id: "draws", label: lang === "ar" ? "🎨 رسمات" : "🎨 Drawings" },
    { id: "photos", label: lang === "ar" ? "📷 صور" : "📷 Photos" },
    { id: "answers", label: lang === "ar" ? "💌 أجوبة" : "💌 Answers" },
  ];
  return (
    <>
      <Over title={w("album")} tone="u-skybg a-over" onClose={close} right={worthABook(days) && <button data-paper className="u-round" onClick={() => setBook(true)} aria-label={w("book")}><Icon name="book" className="size-7" /></button>}>
        <div className="a-top">
          {n > 0 && <p>{numberShows(n, lang) && <Count className="u-big u-num" n={n} />}<b className="u-h2">{w(`flower.${enForm(n, lang)}`)}</b></p>}
          <span>{w("garden.rule")}</span>
        </div>
        <Meadow us={us} onDay={setDay} />
        <div className="a-days">
          {days.length > 0 && (
            <div className="st-tools-strip no-scrollbar" role="group" aria-label={w("album")}>
              {filters.map((f) => (
                <button key={f.id} type="button" className="st-chip-btn" data-paper aria-pressed={filter === f.id} onClick={() => { vibrate("tick"); setFilter(f.id); }}>
                  {f.label}
                </button>
              ))}
            </div>
          )}
          <StampRow us={us} open={(it) => setLook({ k: "stamp", it })} />
          {filter !== "all" && filtered.length === 0 && <p className="u-quiet" style={{ textAlign: "center" }}>{lang === "ar" ? "ماكو ذكريات بهذا الفلتر" : "No memories match this filter"}</p>}
          {newest && (
            <section className="a-day">
              <h2>
                <button data-paper onClick={() => setDay(newest.day)}>
                  {bloom ? <DayFlower day={newest.day} kind={bloom.kind} size={48} /> : null}
                  <span><b className="u-h2">{newest.day === today ? w("me.today") : formatDay(newest.day, { weekday: "long" })}</b><small>{formatDay(newest.day, { day: "numeric", month: "long" })}</small></span>
                </button>
                <Heart us={us} day={newest.day} />
              </h2>
              <Spread us={us} d={newest} open={setLook} />
              <Lines us={us} day={newest.day} add />
            </section>
          )}
          {best.length > 0 && (
            <section>
              <h2 className="u-h2">{w("best")}</h2>
              <div className="a-best">
                {best.map((d) => (
                  <button key={d.day} data-paper onClick={() => setDay(d.day)}>
                    <Cover us={us} d={d} />
                    <Heart us={us} day={d.day} size={36} still /><b>{formatDay(d.day, { day: "numeric", month: "long" })}</b>
                  </button>
                ))}
              </div>
            </section>
          )}
          <PicsAsk us={us} />
          <Months us={us} days={days} onDay={setDay} />
          {!end && <div ref={foot} style={{ height: 1 }} />}
          {end && worthABook(days) && (
            <section className="a-foot">
              <button data-paper className="u-btn u-btn-sun" onClick={() => setBook(true)}><Icon name="book" className="size-6" />{w("book")}</button>
              <PicsRow us={us} />
            </section>
          )}
        </div>
      </Over>
      {day && <DayPage us={us} day={day} close={() => setDay(null)} />}
      {book && <Book us={us} close={() => setBook(false)} />}
      {look && <Closer us={us} look={look} close={() => setLook(null)} />}
    </>
  );
}

/** The picture a day is known by. */
function Cover({ us, d }: { us: Us; d: AlbumDay }) {
  const meal = d.meals.find((m) => m.parts.filter((p) => p.photo).length === 2) ?? d.meals[0];
  if (meal) return <span className="a-cover" data-two>{theirsFirst(us, meal.parts).map((p, k) => <Photo key={k} path={p?.photo} />)}</span>;
  if (d.photos.length) return <span className="a-cover"><Photo path={d.photos[0].path} /></span>;
  if (d.drawings.length) return <span className="a-cover"><svg viewBox="0 0 1000 1000" aria-hidden><Strokes list={d.drawings[0].strokes} /></svg></span>;
  if (d.stamps.length) return <span className="a-cover a-coverflower"><StampArt g={d.stamps[0]} day={d.day} rtl={us.dir === "rtl"} size={104} /></span>;
  return <span className="a-cover a-coverflower"><DayFlower day={d.day} kind={us.s.blooms.find((b) => b.day === d.day)?.kind} size={96} /></span>;
}

export function Spread({ us, d, open }: { us: Us; d: AlbumDay; open: (l: Look) => void }) {
  const { w } = us;
  const small = d.meals.length > 1 && d.meals.length % 2 === 0 ? d.meals.length : d.meals.length - 1;
  return (
    <div className="a-spread">
      {d.meals.map((m, i) => (
        <button key={m.id} data-paper className="a-plates" data-wide={i < d.meals.length - small || undefined} onClick={() => open({ k: "meal", it: m })} aria-label={w("post.reveal.meal", { slot: w(`slot.${m.slot}`) })}>
          {theirsFirst(us, m.parts).map((p, k) => <Photo key={k} path={p?.photo} />)}
          <em>{w(m.slot === "snack" ? "log.snack" : `slot.${m.slot}`)}</em>
        </button>
      ))}
      {d.stamps.map((g) => <StampLine key={g.id} us={us} g={g} open={(it) => open({ k: "stamp", it })} />)}
      {d.answer && <Said us={us} a={d.answer} />}
      {d.drawings.map((x, i) => (
        <button key={x.id} data-paper className="a-draw" data-wide={(d.drawings.length % 2 === 1 && i === 0) || undefined} onClick={() => open({ k: "draw", it: x })}>
          <svg viewBox="0 0 1000 1000" aria-hidden><Strokes list={x.strokes} /></svg>
          <span><Bean role={roleOf(us, x.by)} face="happy" size={40} bust className="a-by" /><b>{wordOf(us, x)}</b></span>
        </button>
      ))}
      {d.photos.length > 0 && (
        <div className="a-pics" data-n={Math.min(3, d.photos.length)}>
          {d.photos.map((p) => <button key={p.id} data-paper onClick={() => open({ k: "pic", it: p })} aria-label={w("chat.photo")}><Photo path={p.path} /></button>)}
        </div>
      )}
    </div>
  );
}

/** What each of them said, with the question over it. */
function Said({ us, a, big }: { us: Us; a: Answer; big?: boolean }) {
  const { s, lang, w } = us;
  const q = questionFor(s.couple?.id ?? "", a.day);
  const [theirs, mine] = theirsFirst(us, a.parts);
  const seated = (seat: string | null | undefined) => s.members.find((m) => String(m.seat) === seat);
  const same = q.kind === "who" && !!mine?.body && mine.body === theirs?.body;
  return (
    <div className="a-said u-coral" data-big={big || undefined}>
      <p className="u-h2">{questionText(q, lang)}</p>
      <div data-who={q.kind === "who" || undefined}>
        {[theirs, mine].map((p, i) => {
          if (!p) return null;
          const role = roleOf(us, p.user_id);
          const picked = q.kind === "who" ? seated(p.body) : undefined;
          return (
            <span key={i} className={`a-bub a-${role}`} data-me={i === 1 || undefined}>
              {picked ? <><Bean role={picked.role} face={same ? "laugh" : "calm"} size={46} bust /><b>{picked.name}</b></> : p.body}
            </span>
          );
        })}
      </div>
      {same && big && <b className="a-same">{w("q.same")}</b>}
    </div>
  );
}

/** One thing from the album over the whole screen. */
export function Closer({ us, look, close }: { us: Us; look: Look; close: () => void }) {
  const { w } = us;
  if (look.k === "draw") {
    const by = roleOf(us, look.it.by);
    return (
      <Over title={wordOf(us, look.it)} tone={by === "bride" ? "u-sun" : "u-blue"} onClose={close}>
        <div className="a-one">
          <Bean role={by} face="laugh" size={120} bust touch />
          <svg viewBox="0 0 1000 1000" className="u-canvas" role="img" aria-label={wordOf(us, look.it)}><Strokes list={look.it.strokes} /></svg>
        </div>
      </Over>
    );
  }
  if (look.k === "stamp") return <StampPage us={us} g={look.it} close={close} again={(id) => show({ k: "goal", id })} />;
  if (look.k === "pic") return <Pic us={us} p={look.it} close={close} />;
  const two = theirsFirst(us, look.it.parts);
  return <OldPlates us={us} title={w(look.it.slot === "snack" ? "log.snack" : `slot.${look.it.slot}`)} theirs={two[0]} mine={two[1]} close={close} />;
}

/** A chat photo, with its way out of the album. It stays here until closed, so one more tap puts it back. */
function Pic({ us, p, close }: { us: Us; p: ChatPhoto; close: () => void }) {
  const { w, s } = us;
  const by = roleOf(us, p.by ?? undefined);
  const out = s.albumOut.includes(p.id);
  const take = async () => {
    const was = s.albumOut;
    showAtOnce({ albumOut: out ? was.filter((x) => x !== p.id) : [...was, p.id] });
    if (!(await us.tryIt(() => rpc("album_take", { p_post: p.id, p_out: !out })))) showAtOnce({ albumOut: was });
    refresh(["albumOut"], 0);
  };
  return (
    <Over title={w("chat.photo")} tone={by === "bride" ? "u-sun" : "u-blue"} onClose={close}>
      <div className="a-one a-pic"><Bean role={by} face={out ? "calm" : "love"} size={110} bust touch /><div className="u-frame" data-out={out || undefined}><Photo path={p.path} /></div></div>
      <div className="u-foot"><button data-paper className="u-btn u-btn-soft a-paperbtn" onClick={() => void take()}>{w(out ? "pics.back" : "pics.out")}</button></div>
    </Over>
  );
}

// ------------------------------------------------------------------ the week for two
type Page = "photos" | "said" | "draw" | "garden";
/** What the week holds, and the pages that have something on them. */
export function weekOf(us: Us, days: AlbumDay[]): { list: Day[]; photos: string[]; said: Answer | null; same: number; asked: number; drawing: Drawing | null; blooms: Day[]; pages: Page[] } | null {
  const list = recapWeek(us.today);
  if (!list) return null;
  const mine = days.filter((d) => d.day >= list[0] && d.day <= list[6]);
  // One from each day before a second from any, so the page shows the whole week.
  const pairs = mine.map((d) => d.meals.map((m) => theirsFirst(us, m.parts).flatMap((p) => (p?.photo ? [p.photo] : []))));
  const photos: string[] = [];
  for (let round = 0; round < 4; round++) for (const d of pairs) photos.push(...(d[round] ?? []));
  const answers = mine.flatMap((d) => (d.answer ? [d.answer] : []));
  const isSame = (a: Answer) => a.parts.length === 2 && a.parts[0].body?.trim() === a.parts[1].body?.trim();
  const own = answers.filter((a) => questionFor(us.s.couple?.id ?? "", a.day).kind === "say");
  const said = own.sort((a, b) => len(b) - len(a))[0] ?? answers.find(isSame) ?? answers[0] ?? null;
  const drawing = mine.flatMap((d) => d.drawings).sort((a, b) => ink(b) - ink(a))[0] ?? null;
  const blooms = us.s.blooms.map((b) => b.day).filter((d) => d >= list[0] && d <= list[6]);
  const pages: Page[] = [...(photos.length ? ["photos" as const] : []), ...(said ? ["said" as const] : []), ...(drawing ? ["draw" as const] : []), ...(blooms.length ? ["garden" as const] : [])];
  if (pages.length < 2) return null;
  return { list, photos, said, same: answers.filter(isSame).length, asked: answers.length, drawing, blooms, pages };
}
const len = (a: Answer) => a.parts.reduce((n, p) => n + (p.body?.length ?? 0), 0);
const ink = (d: Drawing) => d.strokes.reduce((n, s) => n + s.p.length, 0);

export function Week({ us, close }: { us: Us; close: () => void }) {
  const { w, lang, theirRole, myRole } = us;
  const days = useAlbum(us);
  const week = weekOf(us, days);
  const [at, setAt] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  if (!week) return null;
  const page = week.pages[Math.min(at, week.pages.length - 1)];
  const last = at >= week.pages.length - 1;
  const go = (n: number) => {
    setAt(n);
    top.current?.closest(".u-over")?.scrollTo(0, 0);
  };
  const tone = { photos: "u-sun", said: "u-coral", draw: "u-blue", garden: "u-skybg" }[page];
  const range = `${formatDay(week.list[0], { day: "numeric", month: week.list[0].slice(5, 7) === week.list[6].slice(5, 7) ? undefined : "long" })} ${lang === "ar" ? "إلى" : "to"} ${formatDay(week.list[6], { day: "numeric", month: "long" })}`;
  return (
    <Over title={w("week")} tone={`${tone} a-weekover`} onClose={() => (at ? go(at - 1) : close())}>
      <div ref={top} className="a-dots" aria-label={`${at + 1} / ${week.pages.length}`}>{week.pages.map((p, i) => <i key={p} data-on={i <= at || undefined} />)}</div>
      <div key={page} className="a-page">
        {page === "photos" && (
          <>
            <div className="a-fan" data-n={Math.min(6, week.photos.length)}>{week.photos.slice(0, 6).map((p) => <span key={p}><Photo path={p} /></span>)}</div>
            <div className="a-say"><h2 className="u-big">{numberShows(week.photos.length, us.lang) && week.photos.length} <small>{w(`dish.${enForm(week.photos.length, lang)}`)}</small></h2><p>{range}</p></div>
          </>
        )}
        {page === "said" && week.said && (
          <>
            <Said us={us} a={week.said} big />
            {week.asked > 1 && week.same > 0 && <p className="a-score">{w("week.same", { n: week.same, of: week.asked })}</p>}
          </>
        )}
        {page === "draw" && week.drawing && (
          <div className="a-one">
            <Bean role={roleOf(us, week.drawing.by)} face="cool" size={120} bust touch />
            <svg viewBox="0 0 1000 1000" className="u-canvas" role="img" aria-label={wordOf(us, week.drawing)}><Strokes list={week.drawing.strokes} /></svg>
            <h2 className="u-h">{wordOf(us, week.drawing)}</h2>
          </div>
        )}
        {page === "garden" && (
          <div className="a-row">
            <div style={{ display: "flex", justifyContent: "center", gap: 6 }}><Bean role={theirRole} face="love" look={3} size={128} touch /><Bean role={myRole} face="love" look={-3} size={128} touch /></div>
            <h2 className="u-big">{numberShows(week.blooms.length, us.lang) && week.blooms.length} <small>{w(`flower.${enForm(week.blooms.length, lang)}`)}</small></h2>
            <ol>
              {week.list.map((d) => (
                <li key={d} data-on={week.blooms.includes(d) || undefined}><span>{week.blooms.includes(d) && <DayFlower day={d} kind={us.s.blooms.find((b) => b.day === d)?.kind} size={38} />}</span>{formatDay(d, { weekday: "narrow" })}</li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <div className="u-foot">
        <button data-paper className="u-btn" onClick={() => (last ? show({ k: "album" }) : go(at + 1))}>{last ? w("album") : w("pair.next")}</button>
      </div>
    </Over>
  );
}

// ------------------------------------------------------------------ the way in, on home
/** One wide tile under the others: the album, and on Friday and Saturday the week for two in its place. */
export function AlbumTile({ us }: { us: Us }) {
  const { w } = us;
  const days = useAlbum(us);
  const week = weekOf(us, days);
  // While the week's story waits further up, this stays the album: the story ends in the week for two.
  const prefs = usePrefs(), told = week && prefs.seen.includes(tellId(weekStartOf(storyWeekDay(us.today))));
  const pics = days.flatMap((d) => d.meals.flatMap((m) => theirsFirst(us, m.parts).flatMap((p) => (p?.photo ? [p.photo] : [])))).slice(0, 3);
  const pic = days.flatMap((d) => d.drawings)[0];
  if (!days.length && !us.s.blooms.length) return null;
  return (
    <button data-paper className={`u-tile a-tile ${told ? "u-sun" : "u-mist"}`} onClick={() => show({ k: told ? "week" : "album" })}>
      <span className="u-grow"><h2 className="u-h2">{w(told ? "week" : "album")}</h2></span>
      <span className="a-stack" aria-hidden>
        {pics.length ? pics.map((p) => <span key={p}><Photo path={p} /></span>) : pic ? <span><svg viewBox="0 0 1000 1000"><Strokes list={pic.strokes} /></svg></span> : <Icon name="heart" className="size-8" />}
      </span>
    </button>
  );
}
