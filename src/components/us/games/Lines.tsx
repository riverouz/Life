"use client";
import "@/app/lines.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { draft, setDraft } from "@/lib/drafts";
import { rpc } from "@/lib/duo/client";
import { firstSeat, isFull, LONGEST, readSheet, SCENES, unread, type Line, type Sheet } from "@/lib/duo/lines";
import { markOpen, sawOpen } from "@/lib/duo/lifted";
import { later, peekDuo, post, refresh, setPlace, showAtOnce } from "@/lib/duo/store";
import { factsOf, nextOurs, oursOf } from "@/lib/duo/ours";
import { readyText, storyFor, titleOf, whatOf, type Scene, type Story } from "@/lib/duo/stories";
import type { Role, Strip } from "@/lib/duo/types";
import { useJobs } from "../useJobs";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { BeanShape, Duo, isFace, type Face } from "../Bean";
import { PokeButton } from "../Meet";
import { Over, Pan } from "../parts";
import { toast } from "@/lib/toast";
import { Duet } from "../pea/shows";
import type { Us } from "../useUs";
import { GameArt } from "./art";
import { airOf, CarFront, FRONT, PLACES, propOf } from "./scenes";

/** Say it for me: write what the other one says in a story, alone, and read it all once both are in. */
export function Lines({ us, close }: { us: Us; close: () => void }) {
  const { s, me, w, tryIt } = us;
  // A story about the two that only a newer Life can tell isn't here yet for this one.
  const strips = useMemo(() => s.strips.filter((x) => !x.about || oursOf(x.about)), [s.strips]);
  const left = useJobs()?.all.filter((j) => !j.done).length ?? 0;
  const next = useMemo(() => nextOurs(factsOf(s, left, us.today), s.strips), [s, left, us.today]);
  const [at, setAt] = useState<{ id: string; told: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setPlace("lines");
    return () => setPlace(null);
  }, []);
  const fresh = at ? undefined : unread(strips, sawOpen);
  if (fresh) setAt({ id: fresh.id, told: false });
  const open = strips.find((x) => !x.done_at && !x.mine) ?? strips.find((x) => !x.done_at), shown = at && strips.find((x) => x.id === at.id);
  const begin = async (about: Strip["about"] = null) => {
    setBusy(true);
    await tryIt(async () => {
      const id = await (about ? rpc<string>("story_new", { p_about: about }) : rpc<string>("lines_new")), { strips } = peekDuo();
      // On the screen at once; what the server says takes its place a moment later.
      if (!strips.some((x) => x.id === id)) showAtOnce({ strips: [{ id, n: Math.max(about ? 1_000_000 - 1 : -1, ...strips.filter((x) => !!x.about === !!about).map((x) => x.n)) + 1, about, by: me?.seat ?? 0, created_at: new Date().toISOString(), mine: null, theirs: null, theirs_in: false, put_at: null, done_at: null, my_marks: null, their_marks: null }, ...strips] });
      refresh(["strips"], 0);
      setAt(null);
    });
    setBusy(false);
  };
  const ours = next && oursOf(next);
  const past = <Past us={us} strips={strips} not={shown?.id} read={(id) => { vibrate("tap"); setAt({ id, told: true }); }} />;
  let body: ReactNode;
  if (shown) body = shown.done_at && !at.told ? <Show key={shown.id} us={us} x={shown} done={() => { markOpen(shown.id); setAt({ id: shown.id, told: true }); }} /> : (
    <Read key={shown.id} us={us} x={shown}>
      <button className="u-round u-mist" aria-label={w("lines.again")} onClick={() => setAt({ id: shown.id, told: false })}><Icon name="undo" className="size-6" /></button>
      {open ? <button className="u-btn" onClick={() => setAt(null)}>{w(open.mine ? "back" : "play.yours")}</button> : <button className="u-btn" onClick={() => setAt(null)}>{w("lines.new")}</button>}
    </Read>
  );
  else if (!open) body = (
    <div className="ln-start">
      {ours && next ? <Cover us={us} story={ours} /> : <GameArt kind="lines" size={148} />}
      <p className="u-h2">{w("lines.rule")}</p>
      {ours && next ? (
        <div className="ln-two">
          <button className={`u-btn ${us.myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={busy} onClick={() => void begin(next)}>{w("lines.ours")}</button>
          <button className="u-btn u-btn-soft" disabled={busy} onClick={() => void begin()}>{w("lines.other")}</button>
        </div>
      ) : <button className="u-btn" disabled={busy} onClick={() => void begin()}>{w("play.start")}</button>}
      {past}
    </div>
  );
  else body = open.mine ? <Wait us={us} x={open}>{past}</Wait> : <Ask key={open.id} us={us} x={open} />;
  return <Over title={shown ? titleOf(storyOf(us, shown), us.lang) : w("game.lines")} tone="ln-over" onClose={close} right={!shown && open?.mine && !open.theirs_in && <PokeButton us={us} id={open.id} />}>{body}</Over>;
}

const storyOf = (us: Us, x: Pick<Strip, "n" | "about">): Story => (x.about && oursOf(x.about)) || storyFor(us.s.couple?.id ?? "", x.n);
const useStory = (us: Us, x: Strip) => { const { n, about } = x, c = us.s.couple?.id ?? ""; return useMemo(() => (about && oursOf(about)) || storyFor(c, n), [c, n, about]); };
/** What one of them says, to the other one, in the reader's language. Own words stay as they were written. */
const said = (us: Us, scene: Scene, l: Line | null | undefined, speaker: Role): string => (!l ? "" : "t" in l ? l.t : scene.say[l.l] ? readyText(scene.say[l.l], us.lang, speaker === "groom") : "");
const faceOf = (l: Line | null | undefined): Face => (l && isFace(l.f) ? l.f : "calm");

// ------------------------------------------------------------------ one picture of the story
/** They play their part here and get up to nothing else. */
class Cast extends Duet { skit(): void {} }
const BOX = [0, 0, 360, 250] as const, STAND = { mid: 180, ground: 232, apart: 76, size: 0.86 }, SEAT = { mid: 180, ground: 206, apart: 62, size: 0.8 };
export type Bubble = { role: Role; text: string; /** Not there to be read yet. */ shut?: boolean; mark?: { on: boolean; tap?: () => void } };
function Panel({ us, scene, faces, bubbles, talk, children }: { us: Us; scene: Scene; faces: Record<Role, Face>; /** In the order they are said. */ bubbles: Bubble[]; /** Who speaks right now; a new key each time. */ talk?: { key: string; role: Role; long: number }; children?: ReactNode }) {
  const { lang, dir, myRole, theirRole, w } = us;
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  const n = !!scene.night, prop = scene.with, car = scene.at === "car", front = !!prop && FRONT.has(prop), thing = prop && propOf(prop, scene.note?.[lang === "ar" ? 1 : 0]);
  const cast = useRef<Duet | null>(null);
  const key = talk?.key;
  useEffect(() => {
    if (!key || !talk || !cast.current) return;
    const p = cast.current.pea(talk.role);
    p.talk(Math.min(2.4, 0.5 + talk.long / 22));
    cast.current.other(p).see(p.top(), 2);
    // Once for each line.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <section className="ln-pic" data-night={n || undefined} style={{ background: airOf(scene.at, n) }}>
      <h2 className="ln-what">{whatOf(scene, lang)}</h2>
      <div className="ln-says">
        {bubbles.map((b) => {
          const mine = b.role === myRole, inside = b.shut ? <i className="ln-dots" aria-label={w("lines.secret")}><i /><i /><i /></i> : <span dir="auto">{b.text}</span>;
          const cls = `ln-say ${b.shut ? "" : "u-pop u-live"}`;
          const stamp = b.mark?.on && <em className="u-pop u-live" data-role={b.role}>{mine ? w("lines.me") : us.wt("lines.them")}</em>;
          return b.mark?.tap ? <button key={b.role} className={cls} data-role={b.role} data-end={mine || undefined} aria-pressed={b.mark.on} onClick={b.mark.tap}>{inside}{stamp}</button>
            : <p key={b.role} className={cls} data-role={b.role} data-end={mine || undefined} data-shut={b.shut || undefined}>{inside}{stamp}</p>;
        })}
      </div>
      <div className="ln-set">
        <svg viewBox="0 0 360 250" aria-hidden>{PLACES[scene.at].draw(n)}{thing && !front && thing}</svg>
        <Duo box={BOX} at={car ? SEAT : STAND} left={left} right={right} faces={[faces[left], faces[right]]} moments={false} as={Cast} tune={(d) => { cast.current = d; }} />
        {(car || front) && <svg className="ln-front" viewBox="0 0 360 250" aria-hidden>{car && <CarFront n={n} />}{front && thing}</svg>}
      </div>
      {children}
    </section>
  );
}

/** The first picture of a story that hasn't begun, with its title. */
function Cover({ us, story }: { us: Us; story: Story }) {
  const scene = { ...story.scenes[0], what: story.title };
  return <div className="ln-cover"><Panel us={us} scene={scene} faces={{ bride: "wink", groom: "look" }} bubbles={[]} /></div>;
}

// ------------------------------------------------------------------ writing
const FACES: Face[] = ["happy", "lol", "love", "shock", "cry", "grumpy", "cool", "shy", "wink", "star", "yum", "dizzy", "silly", "sleep", "please", "strong", "look", "sad"];
/** Four scenes, one line each for the other one: a ready line or my own words, and the face that goes with it. */
function Ask({ us, x }: { us: Us; x: Strip }) {
  const { s, w, wt, lang, myRole, theirRole, me } = us;
  const story = useStory(us, x), KEY = `lines-${x.id}`;
  const [sheet, setSheet] = useState<Sheet>(() => readSheet(draft(KEY)));
  // Back where I was, with what I had.
  const [i, setI] = useState(() => Math.min(SCENES - 1, Number(draft(`${KEY}-at`)) || 0));
  // A face chosen by hand stays when another line is picked.
  const [own, setOwn] = useState<readonly number[]>([]);
  const top = useRef<HTMLDivElement>(null), faces = useRef<HTMLDivElement>(null);
  const scene = story.scenes[i], l = sheet[i], text = said(us, scene, l, theirRole), ready = text.trim().length > 0;
  const put = (next: Line) => { const all = sheet.map((o, k) => (k === i ? next : o)); setSheet(all); setDraft(KEY, JSON.stringify(all)); };
  const go = (k: number) => { setI(k); setDraft(`${KEY}-at`, String(k)); top.current?.closest(".u-over")?.scrollTo({ top: 0 }); };
  const face = faceOf(l);
  // The chosen face comes into the row by itself.
  useEffect(() => { faces.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [face, i]);
  const next = () => {
    if (!ready) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    vibrate("confirm");
    if (i < SCENES - 1) return go(i + 1);
    if (!isFull(sheet)) return go(Math.max(0, sheet.findIndex((o) => !o || ("t" in o && !o.t.trim()))));
    const mine = sheet.map((o) => ("t" in o ? { ...o, t: o.t.trim() } : o));
    // Goes out now, or by itself once there is a signal.
    void later("lines_put", { p_id: x.id, p_lines: mine }, ["strips"], {
      strips: s.strips.map((o) => (o.id === x.id ? { ...o, mine } : o)), games: s.games.map((g) => (g.id === x.id ? { ...g, moves: g.moves + 1 } : g)),
    });
  };
  const first = firstSeat(x.n, i) === me?.seat;
  const bubbles: Bubble[] = [{ role: theirRole, text, shut: !ready }, { role: myRole, text: "", shut: true }];
  return (
    <div className="ln" ref={top}>
      <div className="kn-top">
        <button className="kn-back" disabled={!i} onClick={() => { vibrate("tick"); go(i - 1); }} aria-label={w("back")}><Icon name="undo" className="size-6" /></button>
        <span className="kn-dots" role="img" aria-label={`${i + 1} / ${SCENES}`}>{sheet.map((_, k) => <i key={k} data-on={k < i || undefined} data-now={k === i || undefined} />)}</span>
        <span />
      </div>
      <Panel key={i} us={us} scene={scene} faces={{ [theirRole]: face, [myRole]: "calm" } as Record<Role, Face>} bubbles={first ? bubbles.reverse() : bubbles} talk={ready && l && "l" in l ? { key: `${i}-${l.l}`, role: theirRole, long: text.length } : undefined} />
      <h3 className="ln-ask">{wt("lines.says")}</h3>
      <div className="ln-ready">
        {scene.say.map((r, k) => (
          <button key={k} data-role={theirRole} aria-pressed={!!l && "l" in l && l.l === k} onClick={() => { vibrate("tap"); put({ f: own.includes(i) && l ? l.f : r[0], l: k }); }}>{readyText(r, lang, theirRole === "groom")}</button>
        ))}
      </div>
      <div className="ln-faces" ref={faces} role="group" aria-label={w("lines.face")}>
        {FACES.map((f) => <button key={f} data-role={theirRole} aria-label={f} aria-pressed={!!l && l.f === f} disabled={!l} onClick={() => { vibrate("tap"); setOwn([...own, i]); if (l) put({ ...l, f }); }}><svg viewBox="-62 -156 124 124" aria-hidden><BeanShape role={theirRole} face={f} legs={false} /></svg></button>)}
      </div>
      <form className="ln-foot" onSubmit={(e) => { e.preventDefault(); next(); }}>
        <input className="u-field" dir="auto" maxLength={LONGEST} placeholder={w("lines.own")} aria-label={w("lines.own")} enterKeyHint={i < SCENES - 1 ? "next" : "send"} autoComplete="off"
          value={l && "t" in l ? l.t : ""} onChange={(e) => put({ f: l?.f ?? "happy", t: e.target.value })} />
        <button className="u-round" data-role={theirRole} disabled={!ready} aria-label={i < SCENES - 1 ? w("pair.next") : w("send")}><Icon name={i < SCENES - 1 ? "chevronRight" : "send"} className="size-7" /></button>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ waiting, and the stories so far
const FIELD = [0, 0, 390, 236] as const, TWO = { mid: 195, ground: 228, apart: 66 };
function Wait({ us, x, children }: { us: Us; x: Strip; children: ReactNode }) {
  const { w, wt, theirRole, myRole, dir } = us;
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  const face = (r: Role): Face => (r === myRole ? "wink" : "look");
  return (
    <div className="ln-start">
      <div className="e-pair"><Duo box={FIELD} at={TWO} left={left} right={right} faces={[face(left), face(right)]} moments={false} /></div>
      <p className="u-h">{x.theirs_in ? w("lines.opening") : wt("lines.in")}</p>
      {children}
    </div>
  );
}
function Past({ us, strips, not, read }: { us: Us; strips: readonly Strip[]; not?: string; read: (id: string) => void }) {
  const { w, lang } = us;
  const list = strips.filter((x) => x.done_at && x.mine && x.theirs && x.id !== not);
  if (!list.length) return null;
  const count = (m: string | null) => (m ?? "").split("1").length - 1;
  return (
    <section className="ln-past">
      <h2 className="u-h2">{w("lines.past")}</h2>
      {list.slice(0, 30).map((x) => { const story = storyOf(us, x), scene = story.scenes[0], hits = count(x.their_marks) + count(x.my_marks); return (
        <button key={x.id} onClick={() => read(x.id)}>
          <span className="ln-thumb" style={{ background: airOf(scene.at, !!scene.night) }}><svg viewBox="60 60 240 190" aria-hidden>{PLACES[scene.at].draw(!!scene.night)}{scene.with && propOf(scene.with, scene.note?.[lang === "ar" ? 1 : 0])}</svg></span>
          <b>{titleOf(story, lang)}</b>
          {hits > 0 && <span className="ln-got" aria-label={`${w("lines.me")} ${hits}`}><Icon name="check" className="size-4" />{hits}</span>}
        </button>
      ); })}
    </section>
  );
}

// ------------------------------------------------------------------ reading it
/** Both lines of a scene in the order they are said, and the faces that go with them. */
function inScene(us: Us, x: Strip, scene: Scene, i: number): { bubbles: [Bubble, Bubble]; faces: Record<Role, Face> } {
  const { myRole, theirRole, me } = us;
  // What I say was written by them, and the other way round.
  const mine: Bubble = { role: myRole, text: said(us, scene, x.theirs?.[i], myRole) }, theirs: Bubble = { role: theirRole, text: said(us, scene, x.mine?.[i], theirRole) };
  return { bubbles: firstSeat(x.n, i) === me?.seat ? [mine, theirs] : [theirs, mine], faces: { [myRole]: faceOf(x.theirs?.[i]), [theirRole]: faceOf(x.mine?.[i]) } as Record<Role, Face> };
}
/** One scene at a time: what happens, the first line, the answer. A tap is always enough to go on. */
function Show({ us, x, done }: { us: Us; x: Strip; done: () => void }) {
  const { w } = us;
  const story = useStory(us, x);
  const [{ i, n }, setAt] = useState({ i: 0, n: 0 });
  const scene = story.scenes[i], { bubbles, faces } = inScene(us, x, scene, i);
  const wait = n === 0 ? 900 : n === 1 ? 900 + Math.min(1500, bubbles[0].text.length * 32) : 0;
  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => { setAt((a) => ({ ...a, n: a.n + 1 })); vibrate("tick"); }, wait);
    return () => clearTimeout(id);
  }, [i, n, wait]);
  const on = () => {
    if (n < 2) return setAt({ i, n: 2 });
    vibrate("tap");
    if (i < SCENES - 1) setAt({ i: i + 1, n: 0 }); else done();
  };
  const spoken = n > 0 ? bubbles[n - 1] : null, heard = (r: Role) => bubbles.slice(0, n).some((b) => b.role === r);
  const now = Object.fromEntries((["bride", "groom"] as const).map((r) => [r, heard(r) ? faces[r] : "look"])) as Record<Role, Face>;
  return (
    <div className="ln ln-show" onClick={on}>
      <span className="kn-dots" role="img" aria-label={`${i + 1} / ${SCENES}`}>{story.scenes.map((_, k) => <i key={k} data-on={k < i || undefined} data-now={k === i || undefined} />)}</span>
      <Panel key={i} us={us} scene={scene} faces={now} bubbles={bubbles.slice(0, n)} talk={spoken ? { key: `${i}-${n}`, role: spoken.role, long: spoken.text.length } : undefined} />
      <button className="u-btn" data-quiet={n < 2 || undefined} onClick={(e) => { e.stopPropagation(); on(); }}>{i < SCENES - 1 ? w("pair.next") : w("lines.whole")}</button>
    </div>
  );
}

/** The story as one picture: a look at it first, then to the chat or out of Life. */
function Card({ us, card, close }: { us: Us; card: { canvas: HTMLCanvasElement; url: string }; close: () => void }) {
  const { w } = us;
  const [busy, setBusy] = useState(false);
  const file = (type: string) => new Promise<Blob>((ok, no) => card.canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), type, 0.92));
  const run = (job: () => Promise<void>) => { setBusy(true); void us.tryIt(job).then(() => setBusy(false)); };
  return (
    <Pan title={w("lines.card")} onClose={close}>
      <div className="ln-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- made on this phone a moment ago */}
        <img src={card.url} alt="" width={card.canvas.width} height={card.canvas.height} />
        <button className={`u-btn ${us.myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={busy} onClick={() => run(async () => { await post({ kind: "photo", photo: await file("image/jpeg"), meta: { w: card.canvas.width, h: card.canvas.height } }); vibrate("confirm"); toast("", w("lines.sent")); close(); })}>{w("lines.toChat", { name: us.name })}</button>
        <button className="u-btn u-btn-soft" disabled={busy} onClick={() => run(async () => { const { shareBlob } = await import("@/lib/shareCard"); await shareBlob(await file("image/png"), "story.png"); })}>{w("lines.out")}</button>
      </div>
    </Pan>
  );
}

/** The whole story on one page. The lines written for me can be stamped: that one sounds like me. */
function Read({ us, x, children }: { us: Us; x: Strip; children: ReactNode }) {
  const { s, w, theirRole } = us;
  const story = useStory(us, x);
  const page = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  // The picture is made of what is on the screen, so it always looks the same.
  const draw = () => {
    vibrate("tap");
    void us.tryIt(async () => {
      const { storyCard, svgText } = await import("@/lib/duo/storyCard");
      const pics = [...page.current!.querySelectorAll(".ln-set")];
      const canvas = await storyCard(titleOf(story, us.lang), us.dir === "rtl", story.scenes.map((scene, i) => ({
        air: airOf(scene.at, !!scene.night), what: whatOf(scene, us.lang), layers: [...pics[i].querySelectorAll("svg")].map(svgText),
        lines: inScene(us, x, scene, i).bubbles.map((b) => ({ role: b.role, text: b.text, left: (b.role === us.myRole) === (us.dir === "rtl") })),
      })));
      if (canvas) setCard({ canvas, url: canvas.toDataURL("image/jpeg", 0.8) });
    });
  };
  const marks = x.my_marks ?? "0000";
  const stamp = (i: number) => {
    const next = [...marks].map((c, k) => (k === i ? (c === "1" ? "0" : "1") : c)).join("");
    vibrate(next[i] === "1" ? "done" : "tick");
    void later("lines_mark", { p_id: x.id, p_marks: next }, ["strips"], { strips: s.strips.map((o) => (o.id === x.id ? { ...o, my_marks: next } : o)) });
  };
  return (
    <div ref={page} className="ln ln-read">
      <p className="ln-tip">{w("lines.tip")}</p>
      {story.scenes.map((scene, i) => {
        const { bubbles, faces } = inScene(us, x, scene, i);
        return <Panel key={i} us={us} scene={scene} faces={faces} bubbles={bubbles.map((b) => ({ ...b, mark: b.role === theirRole ? { on: x.their_marks?.[i] === "1" } : { on: marks[i] === "1", tap: () => stamp(i) } }))} />;
      })}
      <div className="ln-end">{children}<button className="u-round" aria-label={w("lines.card")} onClick={draw}><Icon name="image" className="size-6" /></button></div>
      {card && <Card us={us} card={card} close={() => setCard(null)} />}
    </div>
  );
}
