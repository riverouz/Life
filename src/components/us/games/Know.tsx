"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { draft, setDraft } from "@/lib/drafts";
import { rpc } from "@/lib/duo/client";
import { ASKS, pack, points, rightOnes, unpack } from "@/lib/duo/know";
import { answerText, askText, asksFor } from "@/lib/duo/knowBank";
import { markOpen, sawOpen } from "@/lib/duo/lifted";
import { refresh, setPlace } from "@/lib/duo/store";
import { formatGameShareLine } from "@/lib/duo/arcade";
import type { Quiz, Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, Duo, type Face } from "../Bean";
import { PokeButton } from "../Meet";
import { Count, Over } from "../parts";
import { Ending } from "../pea/ending";
import type { Us } from "../useUs";
import { GameArt } from "./art";

/** Who knows who: say what's true for me, guess what they'll say, and see it all once both are in. */
export function Know({ us, close }: { us: Us; close: () => void }) {
  const { s, w, tryIt } = us;
  const [id, setId] = useState<string | null>(() => (s.quizzes.find((q) => !q.done_at) ?? s.quizzes.find((q) => q.done_at && !sawOpen(q.id)))?.id ?? null);
  const live = s.quizzes.find((q) => !q.done_at);
  const activeId = id ?? live?.id ?? null;
  const q = s.quizzes.find((x) => x.id === activeId);
  useEffect(() => {
    setPlace("know");
    return () => setPlace(null);
  }, []);
  const [busy, setBusy] = useState(false);
  const begin = async () => {
    setBusy(true);
    await tryIt(async () => {
      const made = await rpc<string>("quiz_new");
      refresh(["quizzes"], 0);
      setId(made);
    });
    setBusy(false);
  };
  const over = !!q?.done_at && !!unpack(q.mine) && !!unpack(q.theirs);
  const win = over && q.winner !== null ? s.members.find((m) => m.seat === q.winner)?.role : undefined;
  return (
    <Over title={w("game.know")} tone={`kn-over ${over ? `f-over ${win ? `f-${win}` : ""}` : ""}`} onClose={close} right={q?.mine && !q.done_at && <PokeButton us={us} id={q.id} />}>
      {!q ? (
        <div className="u-pad u-stack" style={{ marginBlock: "auto", justifyItems: "center", paddingBottom: 48 }}>
          <GameArt kind="know" size={168} />
          <p className="u-h2" style={{ textAlign: "center" }}>{w("know.rule")}</p>
          <button type="button" data-paper className="u-btn" disabled={busy} onClick={() => void begin()}>{w("play.start")}</button>
        </div>
      ) : over ? <Answers us={us} q={q} again={() => void begin()} busy={busy} /> : q.mine ? <Wait us={us} q={q} /> : <Ask key={q.id} us={us} q={q} />}
    </Over>
  );
}

const tones = ({ myRole, theirRole }: Us): CSSProperties => { const t = (r: Role) => (r === "bride" ? "var(--u-sun)" : "var(--u-blue-body)"); return { "--kn-me": t(myRole), "--kn-them": t(theirRole) } as CSSProperties; };
/** Six questions, two taps each: mine sits down on its answer, then theirs on what I think they'll say. */
function Ask({ us, q }: { us: Us; q: Quiz }) {
  const { s, w, wt, lang, myRole, theirRole, tryIt } = us;
  const asks = asksFor(s.couple?.id ?? "", q.n), KEY = `know-${q.id}`;
  const [taps, setTaps] = useState<number[]>(() => [...draft(KEY)].map(Number).filter((x) => x >= 0 && x <= 3).slice(0, ASKS * 2));
  // The last pair stays on the screen for a moment, so both are seen sitting there.
  const [held, setHeld] = useState(false);
  const n = Math.min(ASKS - 1, held ? Math.ceil(taps.length / 2) - 1 : Math.floor(taps.length / 2));
  const a = asks[n], own = taps[n * 2], guess = taps[n * 2 + 1], mine = own === undefined;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const sent = useRef(false);
  const send = (all: number[]) => {
    if (sent.current) return;
    sent.current = true;
    void tryIt(async () => {
      await rpc("quiz_put", { p_id: q.id, p_body: pack({ own: all.filter((_, i) => i % 2 === 0), guess: all.filter((_, i) => i % 2 === 1) }) });
      refresh(["quizzes", "posts"], 0);
    }).then((ok) => { if (ok) setDraft(KEY, ""); else sent.current = false; });
  };
  const full = taps.length >= ASKS * 2;
  const pick = (i: number) => {
    if (held || full) return;
    const next = [...taps, i];
    setTaps(next);
    setDraft(KEY, next.join(""));
    vibrate(next.length % 2 ? "tap" : "confirm");
    if (next.length % 2) return;
    setHeld(true);
    timer.current = setTimeout(() => { if (next.length >= ASKS * 2) send(next); else setHeld(false); }, 620);
  };
  const pickRef = useRef(pick);
  useEffect(() => { pickRef.current = pick; });
  const optCount = a.is.length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.key >= "1" && e.key <= "4") {
        const idx = Number(e.key) - 1;
        if (idx < optCount) {
          e.preventDefault();
          pickRef.current(idx);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [optCount]);
  const back = () => { const next = taps.slice(0, -1); vibrate("tick"); clearTimeout(timer.current); setHeld(false); setTaps(next); setDraft(KEY, next.join("")); };
  const role: Role = mine ? myRole : theirRole;
  return (
    <div className="kn" style={tones(us)}>
      <div className="kn-top">
        <button type="button" data-paper className="kn-back" disabled={!taps.length || full} onClick={back} aria-label={w("back")}><Icon name="undo" className="size-6" /></button>
        <span className="kn-dots" role="img" aria-label={`${n + 1} / ${ASKS}`}>{asks.map((_, i) => <i key={i} data-on={i < n || (i === n && guess !== undefined) || undefined} data-now={i === n || undefined} />)}</span>
        <span />
      </div>
      <div className="kn-ask" key={n}>
        <h2 className="e-q">{askText(a, lang)}</h2>
        <span className="kn-who" key={role} data-role={role}><Bean role={role} face={mine ? "look" : guess === undefined ? "wink" : "happy"} look={0} size={128} bust act={{ key: role, do: "hop" }} /><b className="u-h2">{mine ? w("know.you") : wt("know.them")}</b></span>
        <div className="kn-is">
          {a.is.map((_, i) => (
            <button type="button" data-paper key={i} disabled={full && !held} aria-pressed={own === i || guess === i} data-own={own === i || undefined} data-guess={guess === i || undefined} data-next={role} onClick={() => pick(i)}>
              <b>{answerText(a, i, lang)}</b>
              {(own === i || guess === i) && <span className="kn-sit">{own === i && <Bean role={myRole} face="happy" size={52} bust className="u-pop u-live" />}{guess === i && <Bean role={theirRole} face="wink" size={52} bust className="u-pop u-live" />}</span>}
            </button>
          ))}
        </div>
      </div>
      {full && !held && <button type="button" data-paper className="u-btn" onClick={() => send(taps)}>{w("send")}</button>}
    </div>
  );
}

function Wait({ us, q }: { us: Us; q: Quiz }) {
  const { w, wt, theirRole, myRole, dir } = us;
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  const face = (r: Role): Face => (r === myRole ? "cool" : q.theirs_in ? "wink" : "look");
  return (
    <div className="kn kn-wait">
      <div className="e-pair"><Duo box={[0, 0, 390, 236]} at={{ mid: 195, ground: 228, apart: 66 }} left={left} right={right} faces={[face(left), face(right)]} moments={false} /></div>
      <p className="u-h">{q.theirs_in ? wt("know.theirs") : w("know.in")}</p>
    </div>
  );
}

const FIELD = [-20, 60, 430, 300] as const, PLACE = { mid: 195, ground: 344, apart: 74, size: 1.12 };
/** Every answer of both, side by side, with a tick where the other one knew. */
function Answers({ us, q, again, busy }: { us: Us; q: Quiz; again: () => void; busy: boolean }) {
  const { s, w, wt, lang, me, name, myRole, theirRole, dir } = us;
  const asks = asksFor(s.couple?.id ?? "", q.n), a = unpack(q.mine)!, b = unpack(q.theirs)!;
  const iKnew = rightOnes(a, b), theyKnew = rightOnes(b, a);
  const [up, setUp] = useState(() => sawOpen(q.id));
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    markOpen(q.id);
    const id = setTimeout(() => { setUp(true); vibrate("done"); }, 500);
    return () => clearTimeout(id);
  }, [q.id]);
  const won = q.winner === null ? null : q.winner === me?.seat ? myRole : theirRole;
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  const face = (r: Role): Face => (won ? (r === won ? "laugh" : "grumpy") : "love");
  const shareScore = async () => {
    if (shared || sharing) return;
    setSharing(true);
    try {
      const body = formatGameShareLine({ gameName: w("game.know"), lang, outcome: won === null ? "draw" : won === myRole ? "won" : "lost", mine: points(a, b), theirs: points(b, a) });
      const { post } = await import("@/lib/duo/store");
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not send");
    } finally {
      setSharing(false);
    }
  };
  return (
    <div className="kn-end">
      <h2 className="u-h u-pop u-live">{won === null ? w("know.level") : won === myRole ? w("know.won") : wt("know.lost")}</h2>
      <div className="kn-stage">
        <Duo box={FIELD} at={PLACE} left={left} right={right} faces={[face(left), face(right)]} moments={false} as={Ending} tune={(d) => { const e = d as Ending; e.won = won; e.both = won === null ? true : null; e.start(); }} />
        <b className="u-num u-big" data-role={theirRole} aria-label={name}><Count n={up ? points(b, a) : 0} /></b><b className="u-num u-big" data-role={myRole} aria-label={w("you")}><Count n={up ? points(a, b) : 0} /></b>
      </div>
      <ol className="kn-list">
        {asks.map((x, i) => (
          <li key={i} style={{ animationDelay: `${120 + i * 70}ms` }} className="u-live">
            <h3>{askText(x, lang)}</h3>
            {([[theirRole, b.own[i], a.guess[i], iKnew[i], myRole], [myRole, a.own[i], b.guess[i], theyKnew[i], theirRole]] as const).map(([r, is, said, ok, by]) => (
              <div key={r} data-role={r}>
                <b>{answerText(x, is, lang)}</b>
                {ok ? <span className="kn-ok" data-role={by}><Icon name="check" className="size-4" /></span> : <s>{answerText(x, said, lang)}</s>}
              </div>
            ))}
          </li>
        ))}
      </ol>
      <div className="kn-foot">
        {us.s.phase === "paired" && (
          <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} onClick={() => void shareScore()}>
            {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : sharing ? (lang === "ar" ? "جاري الإرسال..." : "Sending...") : (lang === "ar" ? "💬 شارك النتيجة" : "💬 Share score")}
          </button>
        )}
        <button type="button" data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={busy} onClick={again}>{w("play.again")}</button>
      </div>
    </div>
  );
}
