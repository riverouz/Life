"use client";
import { useEffect, useRef, useState } from "react";
import { daysBetween } from "@/lib/dates";
import { dress, post } from "@/lib/duo/store";
import { bothDays } from "@/lib/duo/habits";
import type { Role, Wear } from "@/lib/duo/types";
import { BOTH_DAYS, isOpen, nextPiece, pieceOf, PIECES, piecesFor, SLOTS, type Have, type PieceId, type Slot } from "@/lib/duo/wear";
import { burst } from "@/lib/burst";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { nextTabId } from "../../Segments";
import { vibrate } from "../../ui";
import { Bean, BeanShape } from "../Bean";
import type { MoveName } from "../pea/pea";
import { Over } from "../parts";
import { TwoArt } from "./art";
import type { Us } from "../useUs";

/** What opens the pieces: flowers, how close the wedding is, and a honeymoon with a date. */
export const haveOf = ({ s, wedding, today }: Us): Have => ({ flowers: s.blooms.length, daysLeft: wedding ? daysBetween(today, wedding) : 999, trip: !!s.couple?.trip_from, both: bothDays(s.halves) });
const FRAME: Record<Slot, string> = { hat: "-64 -168 128 118", face: "-50 -142 104 96", neck: "-56 -98 112 104", body: "-70 -108 140 118" };
const LIKES: readonly MoveName[] = ["dance", "cheer", "nod", "bounce", "wiggle", "tip"];
const same = (a: Wear, b: Wear) => SLOTS.every((s) => a[s] === b[s]);

/** Lists the worn piece names in slot order, joined by a middle dot. */
export function describeWear(wear: Wear, lang: "en" | "ar"): string {
  const idx = lang === "ar" ? 1 : 0;
  return SLOTS.map((k) => (wear[k] ? pieceOf(wear[k])?.name[idx] : undefined)).filter((x): x is string => !!x).join(" · ");
}

/** Something on the head nearly always, and the rest now and then. */
function luck(have: Have): Wear {
  const out: Wear = {};
  for (const k of SLOTS) {
    const open = piecesFor(k).filter((id) => isOpen(PIECES[id].need, have));
    if (open.length && Math.random() < (k === "hat" ? 0.95 : 0.6)) out[k] = open[Math.floor(Math.random() * open.length)];
  }
  return out;
}

/** The two in front of the mirror. Either of them can dress either one, and both phones show it. */
export function Wardrobe({ us, them = false, close }: { us: Us; them?: boolean; close: () => void }) {
  const { s, w, name, lang, dir } = us;
  const [on, setOn] = useState<"me" | "them">(them ? "them" : "me");
  const [slot, setSlot] = useState<Slot>("hat");
  const [turn, setTurn] = useState(0);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const real = { me: us.me?.wear ?? {}, them: us.them?.wear ?? {} };
  // Trying things on is quick; what's settled on goes to the other phone once the hands are still.
  const [tried, setTried] = useState<{ me?: Wear; them?: Wear }>({});
  const now = { me: tried.me ?? real.me, them: tried.them ?? real.them };
  const send = useRef<() => void>(() => {});
  useEffect(() => {
    send.current = () => {
      for (const k of ["me", "them"] as const) {
        const seat = us[k]?.seat, next = tried[k];
        if (seat !== undefined && next && !same(next, real[k])) void dress(seat, next);
      }
    };
  });
  useEffect(() => {
    if (!tried.me && !tried.them) return;
    const id = setTimeout(() => { send.current(); setTried({}); }, 1600);
    return () => clearTimeout(id);
  }, [tried]);
  useEffect(() => () => send.current(), []);

  const have = haveOf(us), news = nextPiece(have);
  const role: Role = on === "me" ? us.myRole : us.theirRole, other: Role = on === "me" ? us.theirRole : us.myRole;
  const wear = now[on];
  const put = (next: Wear, who: "me" | "them" = on) => { setTried((t) => ({ ...t, [who]: next })); setTurn((n) => n + 1); setShared(false); };
  const pick = (id: PieceId | undefined, el: Element) => {
    vibrate(id && wear[slot] !== id ? "on" : "off");
    if (id && wear[slot] !== id) burst(el, role, 8);
    put({ ...wear, [slot]: wear[slot] === id ? undefined : id });
  };
  const any = () => { vibrate("done"); put(luck(have)); };
  const shareOutfit = async () => {
    if (shared || sharing || same(wear, {})) return;
    setSharing(true);
    try {
      const whoLabel = on === "me" ? (lang === "ar" ? "إطلالتي" : "My outfit") : name;
      const body = `👗 ${whoLabel}: ${describeWear(wear, lang)}`;
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not share");
    } finally {
      setSharing(false);
    }
  };
  const more = news.next && PIECES[news.next];
  return (
    <Over title={w("wear")} onClose={close} right={<button type="button" className="u-round w-any" aria-label={w("wear.any")} onClick={any}><Icon name="dice" className="size-7" /></button>}>
      <div className="w-closet st-paper" data-paper data-role={role}>
        <div className="w-mirror">
          <span className="w-rug" aria-hidden />
          <Bean key={role} role={role} face="calm" look={2} size={196} touch wear={wear} act={turn ? { key: turn, do: LIKES[turn % LIKES.length] } : { key: "in", do: "wave" }} />
          {us.them && (
            <button type="button" className="w-other" data-role={other} aria-label={on === "me" ? name : w("you")} onClick={() => { vibrate("tap"); setOn(on === "me" ? "them" : "me"); setShared(false); }}>
              <Bean role={other} face="look" look={-3} size={76} bust wear={now[on === "me" ? "them" : "me"]} /><b dir="auto">{on === "me" ? name : w("you")}</b>
            </button>
          )}
        </div>
        <div className="w-acts">
          {us.them && <button type="button" className="u-chip" onClick={(e) => { vibrate("confirm"); burst(e.currentTarget, other, 10); put(wear, on === "me" ? "them" : "me"); }}>{w("wear.twin")}</button>}
          {s.phase === "paired" && !same(wear, {}) && (
            <button type="button" className="u-chip" disabled={shared || sharing} onClick={() => void shareOutfit()}>
              {shared ? (lang === "ar" ? "انرسلت ✓" : "Shared ✓") : (lang === "ar" ? "💬 أرسل الإطلالة" : "💬 Show outfit")}
            </button>
          )}
          {!same(wear, {}) && (
            <button
              type="button"
              className="u-chip"
              onClick={() => {
                const prev = { ...wear }, who = on;
                vibrate("off");
                put({}, who);
                offerUndo(w("wear.off"), async () => { put(prev, who); });
              }}
            >
              {w("wear.off")}
            </button>
          )}
        </div>
      </div>
      <div
        className="w-tabs"
        role="tablist"
        onKeyDown={(e) => {
          const next = nextTabId(SLOTS, slot, e.key, dir === "rtl");
          if (next) {
            e.preventDefault();
            vibrate("tick");
            setSlot(next);
          }
        }}
      >
        {SLOTS.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={slot === k} onClick={() => { vibrate("tick"); setSlot(k); }}>{w(`wear.${k}`)}{wear[k] && <i aria-hidden />}</button>
        ))}
      </div>
      <div className="w-list" key={slot}>
        <button className="st-paper" data-paper aria-pressed={!wear[slot]} onClick={(e) => wear[slot] && pick(undefined, e.currentTarget)}><svg viewBox={FRAME[slot]} aria-hidden><BeanShape role={role} wear={{}} legs={slot === "body"} /></svg><b>{w("wear.none")}</b></button>
        {piecesFor(slot).map((id) => {
          const p = pieceOf(id)!, open = isOpen(p.need, have);
          return (
            <button key={id} className="st-paper" data-paper aria-pressed={wear[slot] === id} data-shut={!open || undefined} onClick={(e) => { if (open) return pick(id, e.currentTarget); vibrate("warn"); }} aria-label={open ? undefined : `${p.name[lang === "ar" ? 1 : 0]}. ${p.need === "wedding" ? w("wear.wed") : p.need === "trip" ? w("wear.trip") : p.need === "two" ? w("wear.two", { n: BOTH_DAYS }) : w("wear.more", { n: Number(p.need) - have.flowers })}`}>
              <svg viewBox={FRAME[slot]} aria-hidden><BeanShape role={role} wear={{ [slot]: id }} legs={slot === "body"} /></svg>
              <b>{open ? p.name[lang === "ar" ? 1 : 0] : p.need === "wedding" ? <Icon name="heart" className="size-5" /> : p.need === "trip" ? <Icon name="sun" className="size-5" /> : p.need === "two" ? <span className="w-need u-num"><TwoArt size={20} />{Math.min(have.both, BOTH_DAYS)}/{BOTH_DAYS}</span> : <span className="w-need u-num"><Petal />{Number(p.need) - have.flowers}</span>}</b>
            </button>
          );
        })}
      </div>
      {more && <p className="w-next">{w("garden.rule")}. <b>{more.name[lang === "ar" ? 1 : 0]}</b>: {w("wear.more", { n: news.more })}</p>}
      {have.both < BOTH_DAYS && <p className="w-next">{w("wear.two", { n: BOTH_DAYS })}</p>}
      {!s.online && <p className="w-next">{w("offline")}</p>}
    </Over>
  );
}
export const Petal = () => <svg viewBox="0 0 24 24" className="size-5" aria-hidden><g fill="#ff8a6b">{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={12} cy={5.5} r={4.6} transform={`rotate(${a} 12 12)`} />)}</g><circle cx={12} cy={12} r={3.6} fill="#ffd873" /></svg>;
