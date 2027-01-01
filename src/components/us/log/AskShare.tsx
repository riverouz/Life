"use client";
import { useState } from "react";
import { rpc } from "@/lib/duo/client";
import { peekDuo, refresh } from "@/lib/duo/store";
import { SHARE_KEYS, type Member, type ShareKey } from "@/lib/duo/types";
import { vibrate } from "@/lib/haptics";
import { Bean } from "../Bean";
import { Pan } from "../parts";
import type { Us } from "../useUs";

/** Asked once on each phone, the first time the log opens. Until it's answered nothing new is shared. */
export function AskShare({ us }: { us: Us }) {
  const { w, wt, me, theirRole, tryIt } = us;
  const [choosing, setChoosing] = useState(false);
  const [gone, setGone] = useState(!!me?.share.asked);
  if (gone || !me) return null;
  const answer = (share: Member["share"]) => {
    vibrate("done");
    setGone(true);
    void tryIt(async () => {
      await rpc("me_set", { p: { share: { ...share, asked: true } } });
      refresh(["members", "days"], 0);
    });
  };
  const all = Object.fromEntries(SHARE_KEYS.map((k) => [k, true])) as Member["share"];
  return (
    <Pan title={wt("ask.title")} onClose={() => answer(peekDuo().members.find((m) => m.user_id === me.user_id)?.share ?? {})}>
      {choosing ? (
        <ShareList us={us} />
      ) : (
        <div className="u-stack">
          <div style={{ display: "grid", justifyItems: "center", marginBottom: "0.5rem" }}><Bean role={theirRole} face="look" size={112} bust touch /></div>
          <p>{w("ask.body")}</p>
          <button type="button" data-paper className="u-btn" onClick={() => answer(all)}>{w("ask.all")}</button>
          <button type="button" data-paper className="u-btn u-btn-soft" onClick={() => setChoosing(true)}>{w("ask.some")}</button>
          <button type="button" data-paper className="u-btn u-btn-soft" onClick={() => answer(me.share)}>{w("ask.none")}</button>
        </div>
      )}
    </Pan>
  );
}

/** One switch per number. Off is the start, and turning one off takes back the days already shown. */
export function ShareList({ us }: { us: Us }) {
  const { w, tryIt, me } = us;
  const [mine, setMine] = useState<Member["share"]>(me?.share ?? {});
  const flip = (k: ShareKey) => {
    vibrate("tick");
    const next: Member["share"] = { ...mine, asked: true };
    if (next[k]) delete next[k];
    else next[k] = true;
    setMine(next);
    void tryIt(async () => {
      await rpc("me_set", { p: { share: next } });
      refresh(["members", "days"], 0);
      const { shareNow } = await import("@/lib/duo/share");
      await shareNow(true, next);
    }).then((ok) => !ok && setMine(peekDuo().members.find((m) => m.user_id === me?.user_id)?.share ?? {}));
  };
  return (
    <div>
      <p className="u-quiet" style={{ marginBottom: 8 }}>{w("me.private")}</p>
      {SHARE_KEYS.map((k) => (
        <button key={k} type="button" data-paper role="switch" aria-checked={!!mine[k]} className="u-row" onClick={() => flip(k)}>
          <span className="u-grow a-cap" style={{ fontWeight: 700 }}>{w(`m.${k}`)}</span>
          <span className="u-switch" data-on={!!mine[k]} />
        </button>
      ))}
    </div>
  );
}
