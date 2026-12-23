"use client";
import { useDraft } from "@/lib/drafts";
import { useState } from "react";
import { show, useOver } from "@/lib/duo/overlay";
import { questionFor, questionText } from "@/lib/duo/questions";
import { partOf, revealState } from "@/lib/duo/rules";
import { later } from "@/lib/duo/store";
import { vibrate } from "../ui";
import { Bean } from "./Bean";
import { Over, Pan } from "./parts";
import { Plate } from "./Plates";
import { DuelOver } from "./Duel";
import { Goals } from "./GoalRoad";
import { Jobs } from "./Jobs";
import { Album, Week } from "./Album";
import { DayPage } from "./Day";
import { ShareList } from "./log/AskShare";
import { useUs, type Us } from "./useUs";

export function Overlays() {
  const over = useOver();
  const us = useUs();
  if (!over || us.s.phase === "loading") return null;
  if (us.s.phase !== "paired") return null;
  const close = () => show(null);
  switch (over.k) {
    case "plate": return <Plate key={over.day + over.slot} us={us} day={over.day} slot={over.slot} first={over.file} close={close} />;
    case "question": return <Ask us={us} day={over.day} close={close} />;
    case "duel": return <DuelOver us={us} close={close} />;
    case "jobs": return <Jobs us={us} close={close} />;
    case "goal": return <Goals us={us} close={close} />;
    case "album": return <Album us={us} close={close} />;
    case "day": return <DayPage key={over.day} us={us} day={over.day} close={close} />;
    case "week": return <Week us={us} close={close} />;
    case "share": return <Pan title={us.wt("me.sees")} onClose={close}><ShareList us={us} /></Pan>;
  }
}

function Ask({ us, day, close }: { us: Us; day: string; close: () => void }) {
  const { s, w, wt, myRole, theirRole, me, them, lang } = us;
  const q = questionFor(s.couple?.id ?? "", day);
  const r = s.reveals.find((x) => x.kind === "question" && x.day === day);
  const st = revealState(r, s.me);
  const [text, setText] = useDraft(`question-${day}`);
  const [busy, setBusy] = useState(false);
  const mine = partOf(s.parts, r, s.me)?.body;
  const theirs = partOf(s.parts, r, them?.user_id)?.body;
  const put = async (body: string) => {
    setBusy(true);
    const id = r?.id ?? `local:${day}`;
    const now = new Date().toISOString();
    // Mine goes under its lid at once. Whether theirs is there too, only the server says.
    await later("reveal_put", { p_kind: "question", p_day: day, p_slot: "q", p_body: body }, ["reveals", "parts", "posts"], {
      reveals: r ? s.reveals.map((x) => (x.id === r.id && s.me && !x.done.includes(s.me) ? { ...x, done: [...x.done, s.me] } : x)) : [{ id, kind: "question", day, slot: "q", done: s.me ? [s.me] : [], opened_at: null, created_at: now }, ...s.reveals],
      parts: [...s.parts.filter((x) => !(x.reveal_id === id && x.user_id === s.me)), { reveal_id: id, user_id: s.me ?? "", photo: null, body, at: now }],
    });
    vibrate(14);
    setBusy(false);
  };
  const seated = (seat: string | null | undefined) => s.members.find((m) => String(m.seat) === seat);
  const same = st === "open" && !!mine && (q.kind === "who" ? mine === theirs : mine.trim().toLowerCase() === theirs?.trim().toLowerCase());
  // Each of them says their own answer out loud.
  const answer = (body: string | null | undefined, role: "groom" | "bride", mineSide: boolean) => {
    const picked = q.kind === "who" ? seated(body) : undefined;
    return (
      <div className="u-says" data-me={mineSide}>
        <Bean role={role} face={same ? "love" : "happy"} look={mineSide ? -3 : 3} touch act={{ key: 1, do: "hop" }} />
        <div className={`u-saying u-pop u-${role === "bride" ? "sun" : "blue"}`}>
          {picked ? <><Bean role={picked.role} face="calm" size={58} bust /><b className="u-h">{picked.name}</b></> : <p>{body}</p>}
        </div>
      </div>
    );
  };
  return (
    <Over title={w("q.title")} tone="u-coral" onClose={close}>
      <div className="u-ask">
        <p className="u-big" style={{ fontSize: "calc(clamp(2.25rem, 11vw, 3rem) * var(--zh))", lineHeight: 1.05, letterSpacing: lang === "ar" ? 0 : undefined, textWrap: "balance" }}>{questionText(q, lang)}</p>
        {st === "open" ? (
          <div className="u-answers">
            {answer(theirs, theirRole, false)}
            {answer(mine, myRole, true)}
            <p className="u-h" style={{ textAlign: "center" }}>{same ? w("q.same") : q.kind === "who" ? w("q.differ") : ""}</p>
          </div>
        ) : (
          <>
            {(st === "theirs" || st === "mine") && <p style={{ fontWeight: 700, fontSize: "calc(1.1875rem * var(--zb))" }}>{st === "theirs" ? wt("q.theirs") : w("q.sealed")}</p>}
            {q.kind === "who" ? (
              <div className="u-who">
                {[them, me].map((m) => m && (
                  <button key={m.user_id} disabled={busy} data-role={m.role} aria-pressed={mine === String(m.seat)} onClick={() => void put(String(m.seat))}>
                    <Bean role={m.role} face={mine === String(m.seat) ? "laugh" : "look"} look={m === them ? 3 : -3} />
                    <b className="u-h">{m.name}</b>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="u-duoart"><Bean role={theirRole} face={st === "theirs" ? "wink" : "look"} look={3} /><Bean role={myRole} face={st === "mine" ? "happy" : "look"} look={-3} /></div>
                <div className="u-stack">
                  <textarea className="u-field" style={{ background: "var(--u-paper)" }} maxLength={300} value={text} placeholder={mine ?? w("q.write")} aria-label={w("q.write")} onChange={(e) => setText(e.target.value)} />
                  <button className="u-btn" disabled={busy || !text.trim()} onClick={() => void put(text.trim()).then(() => setText(""))}>{st === "theirs" ? w("q.lift") : w("q.seal")}</button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Over>
  );
}
