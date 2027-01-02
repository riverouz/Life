"use client";
import { useEffect, useRef, useState } from "react";
import { onLive, sendLive } from "@/lib/duo/store";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, isFace, type Face } from "../Bean";
import type { Us } from "../useUs";

const FACES: Face[] = ["laugh", "love", "shock", "grumpy", "cry", "cool"];
const TAUNTS = [
  { id: "nice", en: "Nice!", ar: "عاشت إيدك!" },
  { id: "wait", en: "Wait for it", ar: "اصبر شوية" },
  { id: "rematch", en: "Rematch?", ar: "نعيدها؟" },
  { id: "oh", en: "Oooooh", ar: "أوووه" },
] as const;
type Flight = { id: number; face: Face; mine: boolean; x: number; text?: string };
let count = 0;

/** A face or micro-taunt thrown across the table while both are in the game. */
export function useThrow(us: Us, here: boolean) {
  const [open, setOpen] = useState(false);
  const [flights, setFlights] = useState<Flight[]>([]);
  const last = useRef(0);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);
  const fly = (face: Face, mine: boolean, text?: string) => {
    const f = { id: ++count, face, mine, x: 50 + ((count * 37) % 30) - 15, text };
    setFlights((a) => [...a.slice(-4), f]);
    const tid = setTimeout(() => {
      timers.current.delete(tid);
      setFlights((a) => a.filter((y) => y.id !== f.id));
    }, 1700);
    timers.current.add(tid);
  };
  const catches = useRef(fly);
  useEffect(() => { catches.current = fly; });
  useEffect(() => onLive("face", (p) => { if (typeof p.face === "string" && isFace(p.face)) { vibrate("confirm"); catches.current(p.face, false, typeof p.text === "string" ? p.text : undefined); } }), []);
  const shows = open && here;
  useEffect(() => {
    if (!shows) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [shows]);
  const send = (face: Face, now: number, text?: string) => {
    if (now - last.current < 220) return;
    last.current = now;
    vibrate("tap");
    sendLive("face", text ? { face, text } : { face });
    fly(face, true, text);
  };
  const button = here ? (
    <button type="button" className="u-round x-face" data-paper data-on={shows || undefined} aria-expanded={shows} aria-label={us.w("play.faces")} onClick={() => { vibrate("tick"); setOpen(!shows); }}><Icon name={shows ? "close" : "smile"} className="size-6" /></button>
  ) : null;
  const air = (
    <>
      {shows && (
        <div className="x-row u-live" role="group" aria-label={us.w("play.faces")} style={{ flexWrap: "wrap", justifyContent: "center" }}>
          {FACES.map((f) => <button key={f} type="button" data-paper aria-label={f} data-role={us.myRole} onClick={(e) => send(f, e.timeStamp)}><Bean role={us.myRole} face={f} size={48} bust /></button>)}
          <div className="up-qchips" style={{ width: "100%", justifyContent: "center", paddingTop: 4 }}>
            {TAUNTS.map((t) => <button key={t.id} type="button" data-paper onClick={(e) => send("wink", e.timeStamp, us.lang === "ar" ? t.ar : t.en)}>{us.lang === "ar" ? t.ar : t.en}</button>)}
          </div>
        </div>
      )}
      <div className="x-air" aria-hidden>{flights.map((f) => <span key={f.id} className="u-live" data-mine={f.mine || undefined} style={{ left: `${f.x}%` }}>{f.text ? <b className="u-chip u-sun">{f.text}</b> : <Bean role={f.mine ? us.myRole : us.theirRole} face={f.face} size={118} bust />}</span>)}</div>
    </>
  );
  return { button, air };
}
