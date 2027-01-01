"use client";
import { useEffect, useState, type ReactNode } from "react";
import { formatDay, localDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { post, shelf } from "@/lib/duo/store";
import { inColour, type Numbers as Nums } from "@/lib/duo/then";
import type { Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Count, Over } from "../parts";
import type { Us } from "../useUs";

/** Counted on the server from the whole chat. What was counted last shows until the new answer is here. */
function useNumbers(): Nums | null | undefined {
  const [n, setN] = useState<Nums | null | undefined>(undefined);
  useEffect(() => {
    let on = true, fresh = false;
    void shelf.get<Nums>("numbers").then((x) => on && !fresh && x && setN(x));
    void rpc<Nums>("numbers", { p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Baghdad" })
      .then((x) => { fresh = true; if (on) setN(x); void shelf.put("numbers", x); })
      .catch(() => on && setN((x) => x ?? null));
    return () => { on = false; };
  }, []);
  return n;
}

export function Numbers({ us, close }: { us: Us; close: () => void }) {
  const { w, me, myRole, theirRole, lang } = us;
  const n = useNumbers(), seat = me?.seat ?? 0;
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const two = (x: [number, number]) => ({ mine: x[seat], theirs: x[1 - seat] });
  const race = (label: string, x: [number, number]) => {
    const { mine, theirs } = two(x), top = Math.max(1, mine, theirs);
    if (!mine && !theirs) return null;
    const side = (v: number, role: Role) => <span className="b-side" data-role={role}><i style={{ width: `${Math.round((100 * v) / top)}%` }}><b className="u-num">{v.toLocaleString("en-US")}</b></i></span>;
    return <section key={label} className="nm-race st-paper" data-paper><h2>{label}</h2><div>{side(theirs, theirRole)}{side(mine, myRole)}</div></section>;
  };
  const tile = (tone: string, label: string, big: ReactNode, small?: ReactNode) => <div key={label} className={`nm-tile ${tone} st-paper`} data-paper><span className="u-big u-num">{big}</span><b>{label}</b>{small && <small>{small}</small>}</div>;
  const sum = n ? two(n.all) : null;
  const sinceOk = Boolean(n?.since && Number.isFinite(Date.parse(n.since)));
  const shareNums = async () => {
    if (shared || sharing || !n || !sum) return;
    setSharing(true);
    try {
      const body = `💑 ${(sum.mine + sum.theirs).toLocaleString("en-US")} ${w("nums.all")} · 🔥 ${n.run} ${w("nums.run")}`;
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
  return (
    <Over title={w("nums.short")} onClose={close}>
      <div className="nm-one">
        {n === undefined ? <div className="nm-wait"><Bean role={myRole} face="look" size={128} act={{ key: 1, do: "tip" }} /></div> : !n || !sum || !sinceOk ? (
          <div className="nm-wait"><Bean role={myRole} face="calm" size={128} touch /><p className="u-h2">{w(n === null ? "err.offline" : "nums.none")}</p></div>
        ) : (
          <>
            <div className="nm-top u-skybg st-paper" data-paper>
              <Bean role={theirRole} face={sum.theirs >= sum.mine ? "laugh" : "happy"} size={92} bust touch act={{ key: 1, do: sum.theirs >= sum.mine ? "cheer" : "nod" }} />
              <span><Count className="u-big u-num" n={sum.mine + sum.theirs} /><b>{w("nums.all")}</b></span>
              <Bean role={myRole} face={sum.mine >= sum.theirs ? "laugh" : "happy"} size={92} bust touch act={{ key: 1, do: sum.mine >= sum.theirs ? "cheer" : "nod" }} />
              <span className="nm-share" aria-hidden><i data-role={theirRole} style={{ flexGrow: sum.theirs || 1 }} /><i data-role={myRole} style={{ flexGrow: sum.mine || 1 }} /></span>
              <small><span className="u-num">{sum.theirs.toLocaleString("en-US")}</span><span>{w("nums.since", { when: formatDay(localDay(n.since!), { day: "numeric", month: "long", year: "numeric" }) })}</span><span className="u-num">{sum.mine.toLocaleString("en-US")}</span></small>
            </div>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} onClick={() => void shareNums()}>
                {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (lang === "ar" ? "💬 شارك أرقامنا" : "💬 Share our numbers")}
              </button>
            </div>
            <div className="nm-tiles">
              {tile("u-sun", w("nums.days"), n.days)}
              {tile("u-coral", w("nums.run"), n.run)}
              {n.best && tile("u-blue", w("nums.best"), n.best.n, formatDay(n.best.day, { day: "numeric", month: "long" }))}
              {n.hour !== null && tile("nm-late", w("nums.hour"), <bdi dir="ltr">{String(n.hour).padStart(2, "0")}:00</bdi>)}
            </div>
            <div className="nm-races">{[race(w("nums.first"), n.first), race(w("nums.late"), n.late), race(w("nums.photos"), n.photos), race(w("nums.voice"), n.voice), race(w("nums.faces"), n.faces)]}</div>
            {(n.emoji[0].length > 0 || n.emoji[1].length > 0) && (
              <section>
                <h2 className="u-h2">{w("nums.emoji")}</h2>
                <div className="nm-emo">{([[theirRole, n.emoji[1 - seat]], [myRole, n.emoji[seat]]] as const).map(([role, list]) => <div key={role} data-role={role}><Bean role={role} face="cool" size={56} bust />{list.map(([e, c]) => <span key={e}><i>{inColour(e)}</i><b className="u-num">{c}</b></span>)}</div>)}</div>
              </section>
            )}
          </>
        )}
      </div>
    </Over>
  );
}
