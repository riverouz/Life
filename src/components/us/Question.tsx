"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { formatDay } from "@/lib/dates";
import { setDraft, useDraft } from "@/lib/drafts";
import { allRead, olderAlbum, useMore, type Answer } from "@/lib/duo/album";
import { markOpen, sawOpen } from "@/lib/duo/lifted";
import { questionFor, questionText } from "@/lib/duo/questions";
import { partOf, revealState } from "@/lib/duo/rules";
import { parseJarNotes } from "@/lib/duo/jar";
import { later } from "@/lib/duo/store";
import { newThing } from "@/lib/duo/things";
import { buildJarNote, LOVE_JAR_STORAGE_KEY, prependJarNote } from "@/lib/duo/worldSync";
import type { Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { Icon } from "../Icon";
import { leaveSheet, vibrate } from "../ui";
import { theirsFirst, useAlbum } from "./Album";
import { Bean, Duo, type Face } from "./Bean";
import { Over } from "./parts";
import { isStill } from "./pea/stage";
import type { Us } from "./useUs";

const PAINT: Record<Role, [body: string, shade: string, pocket: string]> = { bride: ["#ffc531", "#f0a500", "#ffd563"], groom: ["#3f7bf6", "#2456c9", "#5c90ff"] };
type State = "none" | "sealed" | "open";

/** An envelope and the letter in it. Closed it has a heart for a seal; open, the letter stands out of it. */
export function Envelope({ role, is, letter, children, wide }: { role: Role; is: State; letter?: ReactNode; children?: ReactNode; wide?: boolean }) {
  const [body, shade, pocket] = PAINT[role], h = wide ? 92 : 116, W = wide ? 320 : 168, m = W / 2;
  return (
    <div className="e-one u-live" data-is={is} data-role={role}>
      <svg className="e-back" viewBox={`0 -62 ${W} ${h + 62}`} aria-hidden>
        <path className="e-up u-live" d={`M12 6L${m - 13}-51q13-10 26 0L${W - 12} 6Z`} fill={pocket} />
        <rect width={W} height={h} rx={20} fill={shade} />
      </svg>
      {letter !== undefined && <div className="e-letter u-live"><div>{letter}</div></div>}
      <svg className="e-front" viewBox={`0 -62 ${W} ${h + 62}`} aria-hidden>
        <path d={`M0 15Q0 6 9 12L${m - 12} ${h * 0.56}q12 9 24 0L${W - 9} 12q9-6 9 3V${h - 20}a20 20 0 0 1-20 20H20A20 20 0 0 1 0 ${h - 20}Z`} fill={body} />
        <path d={`M5 ${h - 7}L${m - 22} ${h * 0.55}M${W - 5} ${h - 7}L${m + 22} ${h * 0.55}`} stroke={pocket} strokeWidth={5} strokeLinecap="round" />
        <g className="e-flap u-live">
          <path d={`M4 9Q8 0 20 0H${W - 20}Q${W - 8} 0 ${W - 4} 9L${m + 14} ${h * 0.63}q-14 11-28 0Z`} fill={pocket} />
          <g transform={`translate(${m} ${h * 0.6})`}><circle r={19} fill="#ff5d4d" /><path d="M0 9.500C-10.500 2-13-2-13-6.500a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2C13-2 10.500 2 0 9.500Z" fill="#fff" transform="scale(.8)" /></g>
        </g>
      </svg>
      {children}
    </div>
  );
}

const FIELD = [0, 0, 390, 236] as const, FEET = { mid: 195, ground: 228, apart: 66 };

/** The question of the day. Each writes a letter; the two envelopes open at the same moment. */
export function Ask({ us, day, close }: { us: Us; day: string; close: () => void }) {
  const { s, w, wt, dir, myRole, theirRole, me, them, lang, today } = us;
  const router = useRouter();
  const q = questionFor(s.couple?.id ?? "", day);
  const r = s.reveals.find((x) => x.kind === "question" && x.day === day);
  const st = revealState(r, s.me);
  const [text, setText] = useDraft(`question-${day}`);
  const [again, setAgain] = useState(false);
  const [going, setGoing] = useState(false); // my letter is on its way into the envelope
  const goingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (goingTimer.current) clearTimeout(goingTimer.current); }, []);
  const [deck, setDeck] = useState(false);
  const [savedJar, setSavedJar] = useState(false);
  useEffect(() => { setSavedJar(false); }, [day]);
  const mine = partOf(s.parts, r, s.me)?.body, theirs = partOf(s.parts, r, them?.user_id)?.body;

  // The first time this phone sees both answers, the envelopes open in front of it.
  const [shut, setShut] = useState(() => st === "open" && !!r && day === today && !sawOpen(r.id));
  const [was, setWas] = useState(st);
  if (st !== was) {
    setWas(st);
    if (st === "open") setShut(true);
  }
  const ready = shut && st === "open" && !!theirs && !going;
  useEffect(() => {
    if (!ready || !r) return;
    markOpen(r.id);
    const id = setTimeout(() => { vibrate("done"); setShut(false); }, isStill() ? 0 : 760);
    return () => clearTimeout(id);
  }, [ready, r]);

  const put = async (body: string) => {
    const id = r?.id ?? `local:${day}`, now = new Date().toISOString();
    vibrate("confirm");
    setGoing(true);
    if (goingTimer.current) clearTimeout(goingTimer.current);
    goingTimer.current = setTimeout(() => { goingTimer.current = null; setGoing(false); setAgain(false); setText(""); }, isStill() || q.kind === "who" ? 0 : 620);
    // Mine goes into its envelope at once. Whether theirs is there too, only the server says.
    await later("reveal_put", { p_kind: "question", p_day: day, p_slot: "q", p_body: body }, ["reveals", "parts", "posts"], {
      reveals: r ? s.reveals.map((x) => (x.id === r.id && s.me && !x.done.includes(s.me) ? { ...x, done: [...x.done, s.me] } : x)) : [{ id, kind: "question", day, slot: "q", done: s.me ? [s.me] : [], opened_at: null, created_at: now }, ...s.reveals],
      parts: [...s.parts.filter((x) => !(x.reveal_id === id && x.user_id === s.me)), { reveal_id: id, user_id: s.me ?? "", photo: null, body, at: now }],
    });
  };
  const saveAnswerToJar = () => {
    if (savedJar) return;
    const answerBody = theirs?.trim() || mine?.trim() || "";
    if (!answerBody) return;
    const authorName = theirs?.trim() ? (us.name || (lang === "ar" ? "شريكي" : "Partner")) : (me?.name || (lang === "ar" ? "أنا" : "Me"));
    const note = buildJarNote(`${questionText(q, lang)} — ${answerBody}`, authorName);
    try {
      const prev = parseJarNotes(localStorage.getItem(LOVE_JAR_STORAGE_KEY));
      const next = prependJarNote(prev, note);
      if (next.length !== prev.length) localStorage.setItem(LOVE_JAR_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    if (s.phase === "paired") void newThing("jar", note.body, { note: note.by }, note.id);
    setSavedJar(true);
    vibrate("done");
    toast("🫙", lang === "ar" ? "انحفظت بجرة الحب" : "Saved to Love Jar");
  };
  const seated = (seat: string | null | undefined) => s.members.find((m) => String(m.seat) === seat);
  const open = st === "open" && !shut;
  const same = open && !!mine && (q.kind === "who" ? mine === theirs : mine.trim().toLowerCase() === theirs?.trim().toLowerCase());
  // The chat already holds the opened answers; talking about them is a reply to that.
  const post = s.posts.find((p) => p.kind === "reveal" && !p.gone_at && p.meta.reveal === r?.id);
  const long = Math.max(mine?.length ?? 0, theirs?.length ?? 0) > 56;
  const writing = going || (st !== "open" && (st === "empty" || st === "theirs" || again));
  const letter = (body: string | null | undefined) => {
    const p = q.kind === "who" ? seated(body) : undefined;
    return p ? <span className="e-pick"><Bean role={p.role} face={same ? "love" : "calm"} size={84} bust /><b>{p.name}</b></span> : <p dir="auto">{body}</p>;
  };
  const rtl = dir === "rtl";
  const [left, right] = rtl ? [myRole, theirRole] : [theirRole, myRole];
  const faces = (role: Role): Face => (open ? (same ? "love" : "laugh") : role === theirRole ? (st === "theirs" || st === "open" ? "wink" : "calm") : st === "mine" || st === "open" ? "happy" : "look");
  const two = <Duo box={FIELD} at={FEET} left={left} right={right} faces={[faces(left), faces(right)]} moments={false} cue={open ? { key: `open-${r?.id}`, m: same ? "goal" : "open" } : undefined} close={same} />;

  return (
    <>
      <Over title={w("q.title")} tone="u-coral e-over" onClose={close} right={writing && <DeckButton onClick={() => setDeck(true)} label={w("q.past")} />}>
        <h2 className="e-q" data-long={questionText(q, lang).length > 34 || undefined}>{questionText(q, lang)}</h2>
        {writing ? (
          q.kind === "who" ? (
            <>
              {st === "theirs" && <p className="e-in">{wt("q.theirs")}</p>}
              <div className="u-who">
                {[them, me].map((m) => m && (
                  <button key={m.user_id} data-paper disabled={going} data-role={m.role} aria-pressed={mine === String(m.seat)} onClick={() => void put(String(m.seat))}>
                    <Bean role={m.role} face={mine === String(m.seat) ? "laugh" : "look"} look={m === them ? 3 : -3} />
                    <b className="u-h">{m.name}</b>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {st === "theirs" ? <p className="e-in">{wt("q.theirs")}</p> : null}
              <div className="e-pair">{two}{st === "theirs" && <span className="e-held" data-side={rtl ? "right" : "left"}><Envelope role={theirRole} is="sealed" /></span>}</div>
              <form className="e-write" data-role={myRole} data-going={going || undefined} onSubmit={(e) => { e.preventDefault(); if (text.trim() && !going) void put(text.trim()); }}>
                <Envelope
                  role={myRole}
                  is={going ? "sealed" : "open"}
                  wide
                  letter={
                    <>
                      <textarea
                        maxLength={300}
                        dir="auto"
                        value={text}
                        placeholder={mine ?? w("q.write")}
                        aria-label={w("q.write")}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && text.trim() && !going) {
                            e.preventDefault();
                            void put(text.trim());
                          }
                        }}
                      />
                      {text.length >= 220 && (
                        <small className="u-num" dir="ltr" style={{ display: "block", fontSize: "0.75rem", opacity: 0.55 }}>
                          {text.length}/300
                        </small>
                      )}
                    </>
                  }
                >
                  <button data-paper className="u-btn e-go" disabled={!text.trim() || going}>{st === "theirs" ? w("q.lift") : w("q.seal")}</button>
                </Envelope>
              </form>
            </>
          )
        ) : (
          <>
            <div className="e-two" data-shut={shut || undefined} data-long={(open && long) || undefined}>
              <Envelope role={theirRole} is={open ? "open" : st === "mine" ? "none" : "sealed"} letter={open ? letter(theirs) : undefined} wide={open && long} />
              <Envelope role={myRole} is={open ? "open" : "sealed"} letter={open ? letter(mine) : undefined} wide={open && long}>
                {st === "mine" && <button data-paper className="u-round e-pen" aria-label={w("q.change")} onClick={() => { setText(q.kind === "who" ? "" : (mine ?? "")); setAgain(true); }}><Icon name="pen" className="size-5" /></button>}
              </Envelope>
            </div>
            <div className="e-note" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 8 }}>
              {open && post ? <button data-paper className="u-btn u-btn-sm e-talk" onClick={() => { vibrate("tap"); setDraft("chat-reply", post.id); close(); leaveSheet(() => router.push("/chat")); }}><Icon name="chat" className="size-5" />{w("q.talk")}</button> : null}
              {open && q.kind !== "who" && (theirs?.trim() || mine?.trim()) && (
                <button type="button" className="st-chip-btn" data-paper disabled={savedJar} onClick={saveAnswerToJar}>
                  <span aria-hidden>🫙</span>
                  <span>{savedJar ? (lang === "ar" ? "انحفظت ✓" : "Saved ✓") : (lang === "ar" ? "حفظ بجرة الحب" : "Save to Love Jar")}</span>
                </button>
              )}
              {(open ? (same ? w("q.same") : q.kind === "who" ? w("q.differ") : "") : st === "mine" ? w("q.sealed") : "") && (
                <span>{open ? (same ? w("q.same") : q.kind === "who" ? w("q.differ") : "") : st === "mine" ? w("q.sealed") : ""}</span>
              )}
            </div>
            <div className="e-pair e-stand">{two}</div>
            <Peek us={us} day={day} onOpen={() => setDeck(true)} />
          </>
        )}
      </Over>
      {deck && <Deck us={us} skip={day} close={() => setDeck(false)} />}
    </>
  );
}

const CARDS = <svg viewBox="0 0 28 28" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" aria-hidden><rect x={8.5} y={3.5} width={14} height={17} rx={4} transform="rotate(12 15 12)" /><rect x={5} y={7} width={14} height={17} rx={4} fill="var(--u-coral-soft)" /></svg>;
const DeckButton = ({ onClick, label }: { onClick: () => void; label: string }) => <button data-paper className="u-round" onClick={onClick} aria-label={label}>{CARDS}</button>;

/** The answers so far, newest first. */
const sameOf = (a: Answer) => a.parts.length > 1 && !!a.parts[0].body && a.parts[0].body.trim().toLowerCase() === a.parts[1].body?.trim().toLowerCase();
function useAnswers(us: Us, skip: string): Answer[] {
  return useAlbum(us).flatMap((d) => (d.answer && d.day !== skip && d.answer.parts.length > 1 ? [d.answer] : []));
}
/** The top of the pile, looking in from the foot of the page. */
function Peek({ us, day, onOpen }: { us: Us; day: string; onOpen: () => void }) {
  const list = useAnswers(us, day);
  if (!list.length) return null;
  return (
    <button data-paper className="e-peek" onClick={onOpen}>
      <span className="e-sheet" aria-hidden /><span className="e-sheet" aria-hidden />
      <span className="e-sheet"><b className="u-h2">{us.w("q.past")}</b><Icon name="up" className="size-6" /></span>
    </button>
  );
}

/** Old answers as a pile of cards: push the top one away and the day before lies under it. */
function Deck({ us, skip, close }: { us: Us; skip: string; close: () => void }) {
  const { w, dir, theirRole, myRole } = us;
  const list = useAnswers(us, skip), more = useMore(), alike = list.filter(sameOf).length;
  const [at, setAt] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const held = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  const end = allRead(more), left = list.length - at;
  useEffect(() => {
    if (left < 6 && !end && more.ready) void olderAlbum();
  }, [left, end, more.ready]);
  const turn = (by: 1 | -1, way = dir === "rtl" ? 1 : -1) => {
    if (at + by < 0 || at + by >= list.length) return settle();
    vibrate("tick");
    const el = top.current;
    if (!el || isStill()) return setAt(at + by);
    if (by < 0) {
      setAt(at - 1);
      requestAnimationFrame(() => top.current?.animate([{ transform: `translateX(${way * 110}%) rotate(${way * 14}deg)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(0.22, 0.9, 0.28, 1)" }));
      return;
    }
    const from = el.style.transform || "none";
    el.animate([{ transform: from }, { transform: `translateX(${way * 125}%) rotate(${way * 18}deg)` }], { duration: 190, easing: "ease-in", fill: "forwards" }).onfinish = () => setAt((n) => Math.min(list.length - 1, n + 1));
  };
  const turnRef = useRef(turn);
  useEffect(() => { turnRef.current = turn; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const rtl = dir === "rtl";
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        turnRef.current(rtl ? 1 : -1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        turnRef.current(rtl ? -1 : 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dir]);
  const settle = () => {
    const el = top.current;
    if (!el) return;
    if (!isStill()) el.animate([{ transform: el.style.transform || "none" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.3, 1.5, 0.5, 1)" });
    el.style.transform = "";
  };
  const move = (e: PointerEvent) => {
    const h = held.current;
    if (!h || !top.current) return;
    h.dx = e.clientX - h.x;
    if (!h.on) {
      if (Math.abs(e.clientY - h.y) > 14 && Math.abs(h.dx) < 14) return void (held.current = null);
      if (Math.abs(h.dx) < 8) return;
      h.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    top.current.style.transform = `translateX(${h.dx}px) rotate(${h.dx * 0.045}deg)`;
  };
  const drop = () => {
    const h = held.current;
    held.current = null;
    if (!h?.on) return;
    if (Math.abs(h.dx) > 72) turn(1, Math.sign(h.dx) as 1 | -1);
    else settle();
  };
  return (
    <Over title={w("q.past")} tone="u-coral e-over" onClose={close}>
      <div className="e-pile" onPointerDown={(e) => { held.current = { x: e.clientX, y: e.clientY, dx: 0, on: false }; }} onPointerMove={move} onPointerUp={drop} onPointerCancel={() => { held.current = null; settle(); }}>
        {[2, 1, 0].map((k) => list[at + k] && <div key={list[at + k].id} ref={k === 0 ? top : undefined} className="e-card u-live" data-k={k} aria-hidden={k > 0 || undefined}><Card us={us} a={list[at + k]} /></div>)}
      </div>
      <div className="e-turn">
        <button data-paper className="u-round" disabled={at === 0} onClick={() => turn(-1)} aria-label={w("q.newer")}><Icon name="chevronLeft" className="size-7" /></button>
        <span className="e-tally"><b className="u-h2 u-num" dir="ltr">{list.length ? `${at + 1} / ${list.length}${end ? "" : "+"}` : ""}</b>{alike > 1 && <small><Bean role={theirRole} face="love" size={30} bust /><Bean role={myRole} face="love" size={30} bust />{w("q.alike", { n: alike })}</small>}</span>
        <button data-paper className="u-round" disabled={at >= list.length - 1} onClick={() => turn(1)} aria-label={w("q.older")}><Icon name="chevronRight" className="size-7" /></button>
      </div>
    </Over>
  );
}
function Card({ us, a }: { us: Us; a: Answer }) {
  const { s, lang, w, theirRole, myRole } = us;
  const q = questionFor(s.couple?.id ?? "", a.day), two = theirsFirst(us, a.parts);
  const seated = (seat: string | null | undefined) => s.members.find((m) => String(m.seat) === seat);
  const same = sameOf(a);
  return (
    <>
      <small>{formatDay(a.day, { weekday: "long", day: "numeric", month: "long" })}</small>
      <h2 className="u-h">{questionText(q, lang)}</h2>
      <div className="e-said">
        {([theirRole, myRole] as const).map((role, i) => {
          const p = q.kind === "who" ? seated(two[i]?.body) : undefined;
          return <span key={role} data-role={role} data-me={i === 1 || undefined}><Bean role={role} face={same ? "love" : "happy"} look={i ? -3 : 3} size={104} bust /><b dir="auto">{p ? p.name : two[i]?.body}</b></span>;
        })}
      </div>
      {same && <em>{w("q.same")}</em>}
    </>
  );
}
