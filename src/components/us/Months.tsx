"use client";
/* eslint-disable @next/next/no-img-element -- small copies already on this phone */
import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import type { AlbumDay } from "@/lib/duo/album";
import { thumbUrl } from "@/lib/duo/thumbs";
import { monthsBack } from "@/lib/months";
import { vibrate } from "../ui";
import { Heart } from "./Day";
import { DayFlower } from "./Garden";
import { Strokes } from "./games/Draw";
import { StampArt } from "./Stamp";
import type { Us } from "./useUs";

/** A small copy of a photo, fetched once it's near the screen. */
function Thumb({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let on = true;
    const el = box.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      void thumbUrl(path).then((u) => on && setUrl(u));
      return () => { on = false; };
    }
    const eye = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      eye.disconnect();
      void thumbUrl(path).then((u) => on && setUrl(u));
    }, { rootMargin: "300px" });
    eye.observe(el);
    return () => {
      on = false;
      eye.disconnect();
    };
  }, [path]);
  return <span ref={box} className="a-thumb">{url && <img src={url} alt="" draggable={false} />}</span>;
}

/** Every day so far as a calendar of pictures: the photo of the day, else its drawing, else its flower. A tap opens the day. */
export function Months({ us, days, onDay }: { us: Us; days: AlbumDay[]; onDay: (d: Day) => void }) {
  const { s, today, theirRole } = us;
  const by = useMemo(() => new Map(days.map((d) => [d.day, d])), [days]);
  const blooms = useMemo(() => new Map(s.blooms.map((b) => [b.day, b])), [s.blooms]);
  const oldest = [days.at(-1)?.day, ...s.blooms.map((b) => b.day)].filter((d): d is Day => !!d).sort()[0];
  if (!oldest) return null;
  return monthsBack(oldest, today).map((m) => (
    <section key={m.key} className="a-month">
      <h2 className="u-h2">{formatDay(m.first, { month: "long" })}</h2>
      <ol>
        {[...Array(m.lead)].map((_, i) => <li key={`x${i}`} aria-hidden />)}
        {[...Array(daysBetween(m.first, m.last) + 1)].map((_, i) => {
          const day = addDays(m.first, i), d = by.get(day), bloom = blooms.get(day), n = i + 1;
          // Theirs first, and mine where they had none.
          const meal = d?.meals.find((x) => x.parts.some((p) => p.photo));
          const pic = meal ? (meal.parts.find((p) => p.user_id !== s.me && p.photo) ?? meal.parts.find((p) => p.photo))?.photo : d?.photos[0]?.path;
          const ink = !pic ? d?.drawings[0] : undefined, has = !!d || !!bloom;
          return (
            <li key={day} data-today={day === today || undefined}>
              {has ? (
                <button type="button" data-paper aria-label={formatDay(day, { weekday: "long", day: "numeric", month: "long" })} data-pic={!!pic || undefined} data-role={theirRole} onClick={() => { vibrate("tap"); onDay(day); }}>
                  {pic ? <Thumb path={pic} /> : ink ? <span className="a-thumb"><svg viewBox="0 0 1000 1000" aria-hidden><Strokes list={ink.strokes} /></svg></span> : d?.stamps[0] ? <StampArt g={d.stamps[0]} rtl={us.dir === "rtl"} /> : bloom ? <DayFlower day={day} kind={bloom.kind} size={36} bare /> : null}
                  <b className="u-num">{n}</b>
                  {(pic || ink) && d?.stamps[0] && <u><StampArt g={d.stamps[0]} rtl={us.dir === "rtl"} /></u>}
                  {!!d?.hearts && <i><Heart us={us} day={day} size={18} still /></i>}
                </button>
              ) : <span><b className="u-num">{n}</b></span>}
            </li>
          );
        })}
      </ol>
    </section>
  ));
}
