"use client";
import { useState } from "react";
import { dropSticker, MOST, shown, type Sent } from "@/lib/duo/stickers";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, FACES } from "../Bean";
import { PickPhoto } from "../parts";
import { FACE_FOR, PAIRS, POSES } from "../pea/poses";
import type { Us } from "../useUs";
import { nameOf, Own, Pose, roleAt } from "./Sticker";

/** The drawn ones: one of the two up to something, the two together, and the faces. */
export function Drawn({ us, onSend }: { us: Us; onSend: (m: Sent) => void }) {
  const go = (m: Sent) => () => { vibrate("tap"); onSend(m); };
  return (
    <>
      <div className="sk-grid" data-n="4">{POSES.map((id) => <button key={id} aria-label={nameOf(us, { pose: id })} onClick={go({ face: FACE_FOR[id], pose: id })}><Pose id={id} role={us.myRole} size={90} /></button>)}</div>
      <div className="sk-grid" data-n="3">{PAIRS.map((id) => <button key={id} aria-label={nameOf(us, { pose: id })} onClick={go({ face: FACE_FOR[id], pose: id })}><Pose id={id} role={us.myRole} size={122} /></button>)}</div>
      <div className="sk-grid" data-n="5">{FACES.map((f) => <button key={f} aria-label={f} onClick={go({ face: f })}><Bean role={us.myRole} face={f} size={60} bust /></button>)}</div>
    </>
  );
}

/** The ones made from photos: both may send all of them, and each may take away their own. */
export function Ours({ us, onSend, onPick }: { us: Us; onSend: (m: Sent) => void; onPick: (b: Blob) => void }) {
  const { w, me, s } = us, all = shown(s.stickers);
  const [tidy, setTidy] = useState(false);
  const [sure, setSure] = useState<string | null>(null);
  const mine = all.some((x) => x.seat === me?.seat), off = tidy && mine;
  return (
    <>
      <div className="sk-grid sk-ours" data-n="3" data-off={off || undefined}>
        {!off && all.length < MOST && <PickPhoto className="sk-new" label={w("sk.new")} onPick={onPick}><i><Icon name="plus" className="size-8" /></i><b>{w("sk.new")}</b></PickPhoto>}
        {all.map((x) => {
          const own = x.seat === me?.seat;
          return (
            <button key={x.id} disabled={off && !own} aria-label={off ? w("delete") : w("sk.own")} data-sure={(off && sure === x.id) || undefined} onClick={() => {
              if (!off) { vibrate("tap"); onSend({ face: x.face ?? "love", own: x.id }); return; }
              // It goes from their phone and from every message too, so it takes two taps.
              if (sure !== x.id) { vibrate("warn"); setSure(x.id); return; }
              vibrate("off"); setSure(null); void dropSticker(x.id);
            }}>
              <Own sticker={x} role={roleAt(us, x.seat)} size={96} />
              {off && own && <i className="sk-x">{sure === x.id ? w("sk.sure") : <Icon name="trash" className="size-5" />}</i>}
            </button>
          );
        })}
      </div>
      {mine && <button className="u-btn u-btn-soft u-btn-sm sk-tidy" onClick={() => { vibrate("tick"); setTidy(!off); setSure(null); }}><Icon name={off ? "check" : "trash"} className="size-5" />{w(off ? "done" : "sk.remove")}</button>}
    </>
  );
}
