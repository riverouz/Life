"use client";
import { useEffect, useRef, useState } from "react";
import { useDraft } from "@/lib/drafts";
import { formatDay, localDay } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import { askVote, dropVote, letterOf, peasPick, pickVote, type Choice } from "@/lib/duo/vote";
import { voteIdeas } from "@/lib/duo/voteIdeas";
import type { Post, Vote } from "@/lib/duo/types";
import { burst } from "@/lib/burst";
import { holdStill } from "@/lib/feel";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Over, Photo, PickPhoto } from "../parts";
import type { Us } from "../useUs";

export function Votes({ us, id, close }: { us: Us; id?: string; close: () => void }) {
  const v = id ? us.s.votes.find((x) => x.id === id) : undefined;
  if (id && v) return <One key={id} us={us} v={v} close={close} />;
  return <List us={us} close={close} />;
}

/** Whether the coin was already tossed on this phone. The answer is the same whenever that happens. */
const tossed = (v: Vote): boolean => { try { return localStorage.getItem(`life-fate:${v.id}`) !== null; } catch { return false; } };
const TONES = ["u-coral", "u-skybg", "u-sun", "u-mist"] as const;
export const nameOf = (v: Vote, i: number): string => v.options[i]?.t ?? letterOf(i);
/** One question: pick in secret, and once both have, see where each of them stands. */
function One({ us, v, close }: { us: Us; v: Vote; close: () => void }) {
  const { s, w, wt, myRole, theirRole, lang } = us;
  const open = !!v.done_at, agree = open && v.mine === v.theirs;
  const [fate, setFate] = useState(() => tossed(v));
  const [spin, setSpin] = useState<number | null>(null);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cheered = useRef(false);
  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);
  useEffect(() => {
    if (!agree || cheered.current) return;
    cheered.current = true;
    const id = window.setTimeout(() => { vibrate("done"); burst(box.current?.querySelector("[data-won]"), myRole, 26); }, 350);
    return () => window.clearTimeout(id);
  }, [agree, myRole]);
  const won = agree ? v.mine : fate ? peasPick(v) : null;
  /** Back and forth between the two picks, slower and slower, onto the one that was meant all along. */
  const flip = () => {
    if (spin !== null || fate) return;
    const end = peasPick(v), pair = [v.mine!, v.theirs!];
    vibrate("confirm");
    try { localStorage.setItem(`life-fate:${v.id}`, "1"); } catch {}
    if (holdStill()) return setFate(true);
    let n = 0;
    const step = () => {
      const left = 11 - n;
      setSpin(pair[(pair.indexOf(end) + left) % 2]);
      vibrate("tick");
      if (n++ < 11) {
        timerRef.current = window.setTimeout(step, 70 + n * n * 3.2);
        return;
      }
      setSpin(null); setFate(true); vibrate("done");
      timerRef.current = window.setTimeout(() => burst(box.current?.querySelector("[data-won]"), myRole, 22), 40);
    };
    step();
  };
  const line = open ? (agree ? w("vote.same") : fate ? w("vote.fate") : w("vote.differ")) : v.mine !== null ? w("vote.in") : v.theirs_in ? wt("vote.theirs") : w("vote.pick");
  const shareDecision = async () => {
    if (shared || sharing || won === null) return;
    setSharing(true);
    try {
      const body = `🗳️ ${v.title} → ${nameOf(v, won)}`;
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
    <Over title={w("vote")} onClose={close}>
      <div className="v-one">
        <h2 className="u-h" dir="auto">{v.title}</h2>
        <div className="v-opts" ref={box} data-n={v.options.length} role="radiogroup" aria-label={v.title}>
          {v.options.map((o, i) => (
            <button key={i} type="button" data-paper className={o.p ? "" : TONES[i]} role="radio" aria-checked={v.mine === i} aria-disabled={open} data-pic={!!o.p || undefined} data-dim={(open && won !== null && won !== i) || (spin !== null && spin !== i) || undefined} data-won={won === i || undefined}
              onClick={(e) => { if (open) return; vibrate("on"); if (v.mine !== i) burst(e.currentTarget, myRole, 9); pickVote(v, i); }}>
              {o.p && <Photo path={o.p} />}
              <b dir="auto">{o.t ?? letterOf(i)}</b>
              <span className="v-who">
                {open && v.theirs === i && <Bean role={theirRole} face={agree ? "love" : "calm"} size={58} bust className="u-pop" />}
                {v.mine === i && <Bean role={myRole} face={agree ? "love" : "happy"} size={58} bust className="u-pop" />}
              </span>
            </button>
          ))}
        </div>
        <p className="v-line u-h2" aria-live="polite">{line}</p>
        {open && !agree && !fate && <button type="button" data-paper className="u-btn u-btn-sun" disabled={spin !== null} onClick={flip}><Icon name="dice" className="size-7" />{w("vote.peas")}</button>}
        {open && won !== null && (
          <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} onClick={() => void shareDecision()}>
            {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : sharing ? (lang === "ar" ? "جاري الإرسال..." : "Sending...") : (lang === "ar" ? "💬 شارك القرار" : "💬 Share decision")}
          </button>
        )}
        {!open && v.seat === us.me?.seat && <button type="button" data-paper className="u-btn u-btn-soft" onClick={() => { vibrate("off"); dropVote(v); close(); }}>{w("vote.drop")}</button>}
        {open && <button type="button" data-paper className="u-btn u-btn-soft" onClick={() => show({ k: "vote" })}>{w("vote.ask")}</button>}
        {!s.online && <p className="u-quiet">{w("chat.waiting")}</p>}
      </div>
    </Over>
  );
}

type Pic = { blob: Blob; url: string };
/** A new question, what still waits, and what was decided. */
function List({ us, close }: { us: Us; close: () => void }) {
  const { s, w, tryIt, me, lang, today } = us;
  const [title, setTitle] = useDraft("vote");
  const [text, setText] = useState<string[]>(["", ""]);
  const [pics, setPics] = useState<Record<number, Pic>>({});
  const picsRef = useRef<Record<number, Pic>>({});
  useEffect(() => { picsRef.current = pics; }, [pics]);
  useEffect(() => () => {
    for (const pic of Object.values(picsRef.current)) URL.revokeObjectURL(pic.url);
  }, []);
  const [busy, setBusy] = useState(false);
  const live = s.votes.filter((v) => !v.done_at), past = s.votes.filter((v) => v.done_at);
  const ready = !!title.trim() && text.every((t, i) => t.trim() || pics[i]);
  const bare = !title.trim() && !Object.keys(pics).length && text.every((t) => !t.trim());
  const ideas = voteIdeas(today, lang, s.votes);
  const [idea, setIdea] = useState<string | null>(null);
  const ask = async () => {
    setBusy(true);
    const ok = await tryIt(async () => {
      const id = await askVote(title, text.map((t, i): Choice => ({ text: t, photo: pics[i]?.blob })));
      for (const pic of Object.values(picsRef.current)) URL.revokeObjectURL(pic.url);
      setPics({});
      setTitle("");
      vibrate("done");
      show({ k: "vote", id });
    });
    if (!ok) setBusy(false);
  };
  return (
    <Over title={w("vote")} onClose={close}>
      <div className="v-one v-ask">
        {live.length > 0 && <div className="u-stack" style={{ gap: 8 }}>{live.map((v) => <VoteRow key={v.id} us={us} v={v} />)}</div>}
        <form className="v-new st-paper" data-paper onSubmit={(e) => { e.preventDefault(); if (ready && !busy) void ask(); }}>
          <input
            className="u-field"
            dir="auto"
            maxLength={120}
            value={title}
            placeholder={w("vote.what")}
            aria-label={w("vote.what")}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && title.length > 0) {
                e.preventDefault();
                e.stopPropagation();
                setTitle("");
              }
            }}
          />
          {ideas.length > 0 && (bare || idea === title) && (
            <div className="v-ideas no-scrollbar">
              {ideas.map((x) => (
                <button key={x.q} type="button" data-paper aria-pressed={idea === x.q && !bare} onClick={(e) => { vibrate("tick"); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: holdStill() ? "auto" : "smooth" }); setIdea(x.q); setTitle(x.q); setText([x.a, x.b]); }}><b>{x.q}</b></button>
              ))}
            </div>
          )}
          <div className="v-make">
            {text.map((t, i) => (
              <div key={i} className={TONES[i]} data-pic={!!pics[i] || undefined}>
                {/* A picture that is still only on this phone. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {pics[i] && <img src={pics[i].url} alt="" className="u-pop" />}
                <PickPhoto className="u-round v-cam" label={`${w("vote.choice", { n: i + 1 })}: ${w("vote.pic")}`} onPick={(blob) => {
                  vibrate("tick");
                  setPics((p) => {
                    if (p[i]) URL.revokeObjectURL(p[i].url);
                    return { ...p, [i]: { blob, url: URL.createObjectURL(blob) } };
                  });
                }}><Icon name="camera" className="size-6" /></PickPhoto>
                {i > 1 && i === text.length - 1 && <button type="button" className="u-round v-less" aria-label={w("delete")} onClick={() => {
                  vibrate("off");
                  setText(text.slice(0, -1));
                  setPics((p) => {
                    const q = { ...p };
                    if (q[i]) URL.revokeObjectURL(q[i].url);
                    delete q[i];
                    return q;
                  });
                }}><Icon name="close" className="size-5" /></button>}
                <input dir="auto" maxLength={60} value={t} placeholder={w("vote.choice", { n: i + 1 })} aria-label={w("vote.choice", { n: i + 1 })} onChange={(e) => setText(text.map((x, k) => (k === i ? e.target.value : x)))} />
              </div>
            ))}
          </div>
          {text.length < 4 && <button type="button" data-paper className="u-btn u-btn-soft u-btn-sm" onClick={() => { vibrate("tap"); setText([...text, ""]); }}><Icon name="plus" className="size-5" />{w("vote.more")}</button>}
          <button type="submit" data-paper className="u-btn" disabled={!ready || busy || !me}>{w("vote.ask")}</button>
        </form>
        {past.length > 0 && <section><h2 className="u-h2">{w("vote.past")}</h2><div className="u-stack" style={{ gap: 8, marginTop: 10 }}>{past.map((v) => <VoteRow key={v.id} us={us} v={v} />)}</div></section>}
      </div>
    </Over>
  );
}

/** One question as a line: its answers in small, and who still has to pick. */
export function VoteRow({ us, v }: { us: Us; v: Vote }) {
  const { w, wt, myRole, theirRole } = us;
  const agree = v.done_at && v.mine === v.theirs;
  const state = agree ? nameOf(v, v.mine!) : v.done_at ? (tossed(v) ? nameOf(v, peasPick(v)) : w("vote.differ")) : v.mine === null ? (v.theirs_in ? wt("vote.theirs") : w("vote.pick")) : w("plate.wait");
  return (
    <button type="button" className="v-row st-paper" data-paper data-call={(!v.done_at && v.mine === null) || undefined} onClick={() => show({ k: "vote", id: v.id })}>
      <span className="v-mini" aria-hidden>{v.options.slice(0, 2).map((o, i) => (o.p ? <Photo key={i} path={o.p} /> : <i key={i} className={TONES[i]}>{letterOf(i)}</i>))}</span>
      <span className="u-grow"><b dir="auto">{v.title}</b><small dir="auto">{state}{v.done_at && ` · ${formatDay(localDay(v.done_at), { day: "numeric", month: "short" })}`}</small></span>
      {v.done_at ? <><Bean role={theirRole} face={agree ? "love" : "calm"} size={38} bust /><Bean role={myRole} face={agree ? "love" : "calm"} size={38} bust /></> : <Bean role={v.mine === null ? myRole : theirRole} face="look" size={44} bust />}
    </button>
  );
}

/** The same question standing in the chat. */
export function VoteEvent({ us, p }: { us: Us; p: Post }) {
  const v = us.s.votes.find((x) => x.id === p.meta.vote);
  if (!v) return <div className="u-event u-mist"><Icon name="scale" className="size-7" /><span className="u-grow">{us.w("vote")}</span></div>;
  return <div className="v-chat"><VoteRow us={us} v={v} /></div>;
}
