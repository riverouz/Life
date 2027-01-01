"use client";
import { useRef, useState } from "react";
import { EMOJI, recentEmoji, usedEmoji } from "@/lib/emoji";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

/** All of them in groups, with the ones used here lately in front. */
export function EmojiPad({ us, onPick }: { us: Us; onPick: (e: string, el: Element) => void }) {
  const { w } = us;
  // Read once, so the row doesn't shuffle under the finger.
  const [last] = useState(recentEmoji);
  const [at, setAt] = useState(last.length > 3 ? "last" : "love");
  const box = useRef<HTMLDivElement>(null);
  const list = at === "last" ? last : (EMOJI.find((g) => g.id === at)?.all ?? []);
  const tabIds = [...(last.length > 0 ? ["last"] : []), ...EMOJI.map((g) => g.id)];
  const go = (id: string) => { vibrate("tick"); setAt(id); box.current?.scrollTo({ top: 0 }); };
  const onTabsKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!tabIds.length) return;
    if (e.key === "Home") { e.preventDefault(); go(tabIds[0]); return; }
    if (e.key === "End") { e.preventDefault(); go(tabIds[tabIds.length - 1]); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = (e.key === "ArrowRight" ? 1 : -1) * (us.dir === "rtl" ? -1 : 1);
    const cur = tabIds.indexOf(at);
    const next = (Math.max(0, cur) + delta + tabIds.length) % tabIds.length;
    go(tabIds[next]);
  };
  return (
    <div className="e-pad">
      <div className="e-tabs" role="tablist" aria-label={w("chat.emoji")} onKeyDown={onTabsKey}>
        {last.length > 0 && <button type="button" data-paper role="tab" aria-selected={at === "last"} aria-label={w("chat.recent")} onClick={() => go("last")}><Icon name="clock" className="size-6" /></button>}
        {EMOJI.map((g) => <button key={g.id} type="button" data-paper role="tab" aria-selected={at === g.id} aria-label={g.id} onClick={() => go(g.id)}>{g.art}</button>)}
      </div>
      <div className="e-all" ref={box} key={at}>
        {list.map((e) => <button key={e} type="button" onClick={(ev) => { vibrate("tap"); usedEmoji(e); onPick(e, ev.currentTarget); }}>{e}</button>)}
      </div>
    </div>
  );
}
