"use client";
import { useEffect, useRef, useState } from "react";
import { onLive, sendLive } from "@/lib/duo/store";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, isFace, type Face } from "../Bean";
import type { Us } from "../useUs";

const FACES: Face[] = ["laugh", "love", "shock", "grumpy", "cry", "cool"];
type Flight = { id: number; face: Face; mine: boolean; x: number };
let count = 0;

/** A face thrown across the table while both are in the game. It flies over the board on both phones and is gone. */
export function useThrow(us: Us, here: boolean) {
  const [open, setOpen] = useState(false);
  const [flights, setFlights] = useState<Flight[]>([]);
  const last = useRef(0);
  const fly = (face: Face, mine: boolean) => {
    const f = { id: ++count, face, mine, x: 50 + ((count * 37) % 30) - 15 };
    setFlights((a) => [...a.slice(-4), f]);
    setTimeout(() => setFlights((a) => a.filter((y) => y.id !== f.id)), 1700);
  };
  const catches = useRef(fly);
  useEffect(() => { catches.current = fly; });
  useEffect(() => onLive("face", (p) => { if (typeof p.face === "string" && isFace(p.face)) { vibrate("confirm"); catches.current(p.face, false); } }), []);
  const shows = open && here;
  const send = (face: Face, now: number) => {
    if (now - last.current < 220) return;
    last.current = now;
    vibrate("tap");
    sendLive("face", { face });
    fly(face, true);
  };
  const button = here ? (
    <button className="u-round x-face" data-on={shows || undefined} aria-expanded={shows} aria-label={us.w("play.faces")} onClick={() => { vibrate("tick"); setOpen(!shows); }}><Icon name={shows ? "close" : "smile"} className="size-6" /></button>
  ) : null;
  const air = (
    <>
      {shows && <div className="x-row u-live" role="group" aria-label={us.w("play.faces")}>{FACES.map((f) => <button key={f} aria-label={f} data-role={us.myRole} onClick={(e) => send(f, e.timeStamp)}><Bean role={us.myRole} face={f} size={54} bust /></button>)}</div>}
      <div className="x-air" aria-hidden>{flights.map((f) => <span key={f.id} className="u-live" data-mine={f.mine || undefined} style={{ left: `${f.x}%` }}><Bean role={f.mine ? us.myRole : us.theirRole} face={f.face} size={118} bust /></span>)}</div>
    </>
  );
  return { button, air };
}
