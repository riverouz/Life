"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { formatDay, localDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { askJump } from "@/lib/duo/overlay";
import { shelf } from "@/lib/duo/store";
import { thenOf, type Numbers as Nums, type Then } from "@/lib/duo/then";
import type { Role } from "@/lib/duo/types";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Count, Over, Photo } from "../parts";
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
  const { w, me, myRole, theirRole } = us;
  const n = useNumbers(), seat = me?.seat ?? 0;
  const two = (x: [number, number]) => ({ mine: x[seat], theirs: x[1 - seat] });
  const race = (label: string, x: [number, number]) => {
    const { mine, theirs } = two(x), top = Math.max(1, mine, theirs);
    if (!mine && !theirs) return null;
    const side = (v: number, role: Role) => <span className="b-side" data-role={role}><i style={{ width: `${Math.round((100 * v) / top)}%` }}><b className="u-num">{v.toLocaleString("en-US")}</b></i></span>;
    return <section key={label} className="nm-race"><h2>{label}</h2><div>{side(theirs, theirRole)}{side(mine, myRole)}</div></section>;
  };
  const tile = (tone: string, label: string, big: ReactNode, small?: ReactNode) => <div key={label} className={`nm-tile ${tone}`}><span className="u-big u-num">{big}</span><b>{label}</b>{small && <small>{small}</small>}</div>;
  const sum = n ? two(n.all) : null;
  return (
    <Over title={w("nums.short")} onClose={close}>
      <div className="nm-one">
        {n === undefined ? <div className="nm-wait"><Bean role={myRole} face="look" size={128} act={{ key: 1, do: "tip" }} /></div> : !n || !sum || !n.since ? (
          <div className="nm-wait"><Bean role={myRole} face="calm" size={128} touch /><p className="u-h2">{w(n === null ? "err.offline" : "nums.none")}</p></div>
        ) : (
          <>
            <div className="nm-top u-skybg">
              <Bean role={theirRole} face={sum.theirs >= sum.mine ? "laugh" : "happy"} size={92} bust touch act={{ key: 1, do: sum.theirs >= sum.mine ? "cheer" : "nod" }} />
              <span><Count className="u-big u-num" n={sum.mine + sum.theirs} /><b>{w("nums.all")}</b></span>
              <Bean role={myRole} face={sum.mine >= sum.theirs ? "laugh" : "happy"} size={92} bust touch act={{ key: 1, do: sum.mine >= sum.theirs ? "cheer" : "nod" }} />
              <span className="nm-share" aria-hidden><i data-role={theirRole} style={{ flexGrow: sum.theirs }} /><i data-role={myRole} style={{ flexGrow: sum.mine }} /></span>
              <small><span className="u-num">{sum.theirs.toLocaleString("en-US")}</span><span>{w("nums.since", { when: formatDay(localDay(n.since), { day: "numeric", month: "long", year: "numeric" }) })}</span><span className="u-num">{sum.mine.toLocaleString("en-US")}</span></small>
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
                <div className="nm-emo">{([[theirRole, n.emoji[1 - seat]], [myRole, n.emoji[seat]]] as const).map(([role, list]) => <div key={role} data-role={role}><Bean role={role} face="cool" size={56} bust />{list.map(([e, c]) => <span key={e}><i>{e}</i><b className="u-num">{c}</b></span>)}</div>)}</div>
              </section>
            )}
          </>
        )}
      </div>
    </Over>
  );
}

/** Something one of them said or sent on this day, a month, a hundred days or years ago. */
export function ThenCard({ us }: { us: Us }) {
  const { s, w, today, name } = us;
  const router = useRouter();
  const [then, setThen] = useState<Then>(null);
  const can = s.phase === "paired" && s.online;
  useEffect(() => {
    let on = true;
    const id = setTimeout(() => void thenOf(today).then((x) => on && setThen(x)).catch(() => {}), 900);
    return () => { on = false; clearTimeout(id); };
  }, [today, can]);
  // Unsent since then: it isn't shown any more.
  const p = then?.on === today && !s.posts.some((x) => x.id === then.post.id && x.gone_at) ? then.post : null;
  if (!then || !p) return null;
  const mine = p.author === s.me;
  return (
    <button className="th-card" data-pic={!!p.photo || undefined} onClick={() => { vibrate("tap"); askJump(p); router.push("/chat"); }}>
      {p.photo && <Photo path={p.photo} alt={w("chat.photo")} />}
      <span className="th-say"><small><Icon name="clock" className="size-5" />{w(then.k, { n: then.n })}</small>
        {p.body && <b dir="auto">{p.body}</b>}
        <span className="th-who"><Bean role={mine ? us.myRole : us.theirRole} face="happy" size={38} bust />{mine ? w("you") : name}</span>
      </span>
    </button>
  );
}
