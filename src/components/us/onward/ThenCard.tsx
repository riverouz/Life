"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { askJump } from "@/lib/duo/overlay";
import { thenOf, type Then } from "@/lib/duo/then";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Photo } from "../parts";
import type { Us } from "../useUs";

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
    <button data-paper className="th-card" data-pic={!!p.photo || undefined} onClick={() => { vibrate("tap"); askJump(p); router.push("/chat"); }}>
      {p.photo && <Photo path={p.photo} alt={w("chat.photo")} />}
      <span className="th-say"><small><Icon name="clock" className="size-5" />{w(then.k, { n: then.n })}</small>
        {p.body && <b dir="auto">{p.body}</b>}
        <span className="th-who"><Bean role={mine ? us.myRole : us.theirRole} face="happy" size={38} bust />{mine ? w("you") : name}</span>
      </span>
    </button>
  );
}
