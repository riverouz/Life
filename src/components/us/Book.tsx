"use client";
import { useEffect, useRef, useState } from "react";
import { numberShows } from "@/lib/i18n";
import { formatDay } from "@/lib/dates";
import { reachBack, type AlbumDay } from "@/lib/duo/album";
import { drawBook, type BookBlock, type BookDay } from "@/lib/duo/book";
import { fold } from "@/lib/duo/chat";
import { photoUrl } from "@/lib/duo/store";
import { questionFor, questionText } from "@/lib/duo/questions";
import { canSaveFile, saveFile } from "@/lib/saveFile";
import { toPdf } from "@/lib/pdf";
import { toast } from "@/lib/toast";
import { Icon } from "../Icon";
import { enForm, roleOf, theirsFirst, useAlbum, wordOf } from "./Album";
import { Bean } from "./Bean";
import { Over } from "./parts";
import type { Us } from "./useUs";

/** One album day as the book's blocks. */
function bookDay(us: Us, d: AlbumDay): BookDay {
  const { w, lang, s } = us;
  const bloom = s.blooms.find((b) => b.day === d.day);
  const role = (seat: number) => s.members.find((m) => m.seat === seat)?.role ?? us.theirRole;
  const blocks: BookBlock[] = d.meals.map((m) => {
    const two = theirsFirst(us, m.parts);
    return { k: "meal", two: two.map((p) => p?.photo ?? null), label: w(`slot.${m.slot}`), names: two.map((p) => p?.body ?? null) };
  });
  if (d.answer) {
    const q = questionFor(s.couple?.id ?? "", d.day);
    const two = theirsFirst(us, d.answer.parts).flatMap((p) => {
      if (!p?.body) return [];
      const text = q.kind === "who" ? (s.members.find((m) => String(m.seat) === p.body)?.name ?? p.body) : p.body;
      return [{ role: roleOf(us, p.user_id), text }];
    });
    if (two.length) blocks.push({ k: "said", ask: questionText(q, lang), two });
  }
  for (const x of d.drawings) blocks.push({ k: "draw", strokes: x.strokes, word: wordOf(us, x), by: roleOf(us, x.by) });
  for (const p of d.photos) blocks.push({ k: "pic", path: p.path });
  for (const m of d.lines) blocks.push({ k: "line", role: role(m.seat), text: m.line! });
  return {
    day: d.day, title: formatDay(d.day, { weekday: "long" }), sub: formatDay(d.day, { day: "numeric", month: "long", year: "numeric" }), kind: bloom?.kind, bloomed: !!bloom,
    hearts: s.marks.filter((m) => m.day === d.day && m.heart).map((m) => role(m.seat)), blocks,
  };
}
/** Days on which both gave the same answer (ignoring case, whitespace, and Arabic diacritics/hamza/taa-marbuta). */
export function sameAnswerCount(days: readonly AlbumDay[]): number {
  return days.filter((d) => {
    if (d.answer?.parts.length !== 2) return false;
    const a = fold((d.answer.parts[0].body ?? "").trim()).text;
    const b = fold((d.answer.parts[1].body ?? "").trim()).text;
    return a.length > 0 && a === b;
  }).length;
}

/** The album as one file to print. Its pages are drawn here, on the phone, and turn up as they're ready. */
export function Book({ us, close }: { us: Us; close: () => void }) {
  const { w, lang, theirRole, myRole, wedding } = us;
  const days = useAlbum(us);
  const [read, setRead] = useState<boolean | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [of, setOf] = useState(0);
  const [file, setFile] = useState<Blob | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const now = useRef({ us, days });
  useEffect(() => { now.current = { us, days }; });
  useEffect(() => void reachBack(null).then(setRead), []);
  useEffect(() => {
    if (read === null) return;
    let on = true;
    const urls: string[] = [];
    // A beat, so the days that were just read are in.
    const id = setTimeout(async () => {
      const { us, days } = now.current;
      const { s, w, lang, wedding } = us;
      const list = [...days].reverse().map((d) => bookDay(us, d));
      const plates = days.reduce((n, d) => n + d.meals.reduce((k, m) => k + m.parts.filter((p) => p.photo).length, 0), 0);
      const same = sameAnswerCount(days);
      const end = ([["flower", s.blooms.length], ["dish", plates], ["same", same]] as const).filter(([, n]) => n > 0).map(([k, n]): [string, string] => [numberShows(n, lang) ? String(n) : "", w(`${k}.${enForm(n, lang)}`)]);
      const names = [...s.members].sort((a) => (a.role === "bride" ? -1 : 1)).map((m) => m.name);
      const made = await drawBook(
        { text: { names: names.join(lang === "ar" ? " و" : " & "), date: wedding ? formatDay(wedding, { day: "numeric", month: "long", year: "numeric" }) : "", rtl: lang === "ar", end }, days: list, blooms: s.blooms, wedding, photo: photoUrl },
        (n, all, page) => {
          if (!on) return false;
          if (page) {
            urls.push(URL.createObjectURL(page));
            setPages([...urls]);
          }
          setOf(all);
          return true;
        },
      ).catch(() => null);
      if (!on) return;
      if (made) setFile(toPdf(made));
      else setFailed(true);
    }, 60);
    return () => {
      on = false;
      clearTimeout(id);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [read, attempt]);
  const save = async () => {
    if (!file || busy) return;
    setBusy(true);
    try {
      const got = await saveFile(file, `life-${wedding ?? "book"}.pdf`);
      if (got === "saved") toast("", w("book.saved"));
      if (got === "failed") toast("", w("err.other"), 3500);
    } catch {
      toast("", w("err.other"), 3500);
    } finally {
      setBusy(false);
    }
  };
  const n = pages.length;
  return (
    <Over title={w("book")} tone="u-sun" onClose={close}>
      <div className="a-book">
        {/* eslint-disable-next-line @next/next/no-img-element -- pages drawn on this phone */}
        {pages.map((u, i) => <img key={u} src={u} alt={w("book.making", { n: i + 1 })} loading={i > 3 ? "lazy" : undefined} />)}
        {!n && <div className="a-bookwait"><Bean role={theirRole} face="love" look={3} size={120} /><Bean role={myRole} face="love" look={-3} size={120} /></div>}
      </div>
      <div className="a-bookfoot">
        {file ? (
          <>
            <p className="u-h2">{numberShows(n, lang) && n} {w(`book.pages.${enForm(n, lang)}`)}</p>
            {canSaveFile() ? <button type="button" data-paper className="u-btn" disabled={busy} onClick={() => void save()}><Icon name="share" className="size-6" />{w("book.save")}</button> : <p>{w("book.app")}</p>}
            {read === false && <p>{w("book.short")}</p>}
          </>
        ) : failed ? (
          <>
            <p className="u-h2">{w("err.other")}</p>
            <button type="button" data-paper className="u-btn" onClick={() => { setFailed(false); setPages([]); setOf(0); setAttempt((a) => a + 1); }}>
              {lang === "ar" ? "إعادة المحاولة" : "Try again"}
            </button>
          </>
        ) : (
          <>
            <p className="u-h2">{n ? w("book.making", { n }) : w("book.reading")}</p>
            <div className="a-bar" role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={Math.max(1, of)}><i style={{ width: `${of ? (100 * n) / of : 4}%` }} /></div>
          </>
        )}
      </div>
    </Over>
  );
}
