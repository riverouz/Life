"use client";
import { useEffect, useRef, useState } from "react";
import { holdStill } from "@/lib/feel";
import { vibrate } from "../../ui";
import { useUs } from "../useUs";
import { LOOK, type MyDay } from "./data";
import { Rings } from "./Rings";

/**
 * The day's rings, small, at the top edge once the big ones have been scrolled away: a habit ticked further
 * down still fills something you can see. A tap goes back up. `watch` is what it stands in for.
 */
export function Peek({ day, watch }: { day: MyDay; watch: string }) {
  const { w } = useUs();
  const [out, setOut] = useState(false);
  const pill = useRef<HTMLButtonElement>(null), did = useRef(day.did);
  useEffect(() => {
    const el = document.querySelector(watch);
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Only when it left over the top: before the page is laid out it is nowhere at all.
    const io = new IntersectionObserver(([e]) => setOut(!e.isIntersecting && e.boundingClientRect.height > 0 && e.boundingClientRect.bottom < innerHeight / 2));
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);
  useEffect(() => {
    if (did.current < day.did && !holdStill() && typeof pill.current?.animate === "function") pill.current.animate({ scale: ["1", "1.12", "1"] }, { duration: 420, delay: 120, easing: "cubic-bezier(0.3, 0, 0.3, 1)" });
    did.current = day.did;
  }, [day.did]);
  return (
    <button ref={pill} type="button" data-paper className="lk-peek" data-out={out || undefined} tabIndex={out ? 0 : -1} aria-hidden={!out} aria-label={w("top")} onClick={() => { vibrate("tick"); scrollTo({ top: 0, behavior: holdStill() ? "auto" : "smooth" }); }}>
      <Rings size={36} width={5} gap={1} parts={day.rings.map((r) => ({ id: r.id, v: r.v, hue: LOOK[r.id].hue }))} />
      <b className="u-num" dir="ltr">{day.rings[0].big}<small>/{day.rings[0].of}</small></b>
    </button>
  );
}
