"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { updatePrefs } from "@/lib/entries";
import { begin, join, newCode, peekDuo, refresh } from "@/lib/duo/store";
import type { Role } from "@/lib/duo/types";
import { normalizeNum } from "@/lib/num";
import { toast } from "@/lib/toast";
import { Icon } from "../Icon";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { useBackClose, vibrate } from "../ui";
import { Bean, Duo, type Face } from "./Bean";
import { Ending } from "./pea/ending";
import { useUs } from "./useUs";

type Step = "who" | "name" | "how" | "code" | "wait";
const SENT = "life-pair-code", LONG = 8;
export function normalizePairCode(x: string): string {
  return normalizeNum(x).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, LONG);
}
const bare = normalizePairCode;
const dashed = (x: string) => (x.length > 4 ? `${x.slice(0, 4)}-${x.slice(4)}` : x);

/** The code this phone already gave out: opening the app again must not change it. */
function keptCode(couple: string | undefined): string | null {
  try {
    const k = JSON.parse(localStorage.getItem(SENT) ?? "null") as { code: string; couple: string; at: number } | null;
    return k && k.couple === couple && Date.now() - k.at < 23 * 3600_000 ? k.code : null;
  } catch {
    return null;
  }
}

/** Eight letters in two fours, each on a tile of its own. `at` is where the next one goes. */
function Tiles({ code, at }: { code: string; at?: number }) {
  return (
    <span className="w-tiles u-num" dir="ltr" aria-hidden>
      {Array.from({ length: LONG }, (_, i) => <i key={i} data-at={at === i || undefined} data-in={!!code[i] || undefined} style={{ ["--i" as string]: i } as CSSProperties}>{code[i] && <b key={code[i]}>{code[i]}</b>}</i>)}
    </span>
  );
}

/**
 * From nothing to two phones, all of it on the hill the app opens with: choose who you are among the two,
 * say your name, then wake the other one with a code. The scene stays, the two in it move, and what there is to do comes up under it.
 */
export function First() {
  const us = useUs();
  const { w, lang, s, tryIt, wedding, myRole, me, dir } = us;
  const alone = s.phase === "alone", couple = s.couple?.id;
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [on, setOn] = useState<Step>("who");
  const [typed, setTyped] = useState("");
  const [bad, setBad] = useState(0);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  // Once this phone has started, the only two places are the wait and the other one's code.
  const step: Step = alone ? (on === "code" ? "code" : "wait") : on === "wait" ? "how" : on;
  const mine = role ?? myRole, called = name.trim() || me?.name || "";
  const field = useRef<HTMLInputElement>(null);
  const back = step === "name" ? "who" : step === "how" ? "name" : step === "code" ? (alone ? "wait" : called ? "how" : "name") : null;
  const goBack = () => { if (back) { vibrate("tick"); setOn(back); } };
  useBackClose(!!back, goBack, step);

  // A link from the other one carries the code: /?join=ABCD-EFGH
  useEffect(() => {
    const got = new URLSearchParams(window.location.search).get("join");
    if (!got) return;
    const clean = normalizePairCode(got);
    if (clean.length !== LONG) return;
    const id = setTimeout(() => setTyped(clean), 0);
    return () => clearTimeout(id);
  }, []);
  const keep = (got: string) => { setCode(got); try { localStorage.setItem(SENT, JSON.stringify({ code: got, couple, at: Date.now() })); } catch {} };
  useEffect(() => {
    if (!alone || !couple) return;
    const kept = keptCode(couple), t = setTimeout(() => { if (kept) setCode(kept); else void newCode("partner").then(keep).catch(() => {}); }, 0);
    const id = setInterval(() => peekDuo().phase === "alone" && refresh(["members", "couple"], 0), 6000);
    return () => { clearTimeout(t); clearInterval(id); };
    // The code belongs to the pair, and `keep` only writes it down.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alone, couple]);

  const enter = async (it: string) => {
    if (busy) return;
    setBusy(true);
    const ok = await tryIt(() => join({ code: dashed(it), name: called, role: mine, lang }));
    setBusy(false);
    if (!ok) { vibrate("warn"); setBad((n) => n + 1); }
  };
  const start = async () => {
    setBusy(true);
    await tryIt(() => begin({ name: called, role: mine, lang, wedding }));
    setBusy(false);
  };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); vibrate("tap"); toast("", w("pair.copied")); } catch {} };
  const send = async () => {
    // The app itself, not the site: a phone that pairs in a browser tab gets no widget.
    const text = w("pair.msg", { link: `${window.location.origin}/life.apk`, code: code ?? "" });
    if (!navigator.share) return copy(text);
    try { await navigator.share({ text }); } catch {}
  };

  const full = typed.length === LONG;
  const says = step === "who" ? null : step === "name" ? (called ? w("pair.hi", { name: called }) : w("pair.ask")) : step === "how" ? w("pair.wake") : step === "code" ? w("pair.code") : w("pair.wait");
  const face = (r: Role): Face => (step === "who" ? (r === "bride" ? "wink" : "happy") : r !== mine ? "sleep" : step === "name" ? (called ? "laugh" : "look") : step === "code" ? (bad && full ? "shock" : full ? "star" : "look") : step === "wait" ? "calm" : "happy");
  const order: Role[] = dir === "rtl" ? ["groom", "bride"] : ["bride", "groom"];
  return (
    <div className="u w-room" data-step={step}>
      <div className="w-scene">
        <svg className="w-hill" viewBox="0 0 390 200" preserveAspectRatio="none" aria-hidden><path d="M0 62Q195-34 390 62V200H0Z" fill="var(--u-grass)" /></svg>
        {back && <button data-paper className="u-round w-back" aria-label={w("back")} onClick={goBack}><Icon name="chevronLeft" className="size-7 rtl:-scale-x-100" /></button>}
        {step === "who" ? <h1 className="u-big w-who">{w("pair.who")}</h1> : <h1 className="w-say" key={step} data-at={order.indexOf(mine)} aria-live="polite"><bdi>{says}</bdi></h1>}
        <div className="w-two" dir="ltr">
          {order.map((r, i) => (
            <button key={r} data-paper className="w-pea" data-at={i} data-role={r} data-mine={(step !== "who" && r === mine) || undefined} disabled={step !== "who"} tabIndex={step === "who" ? 0 : -1} aria-hidden={step !== "who" || undefined}
              onClick={() => { vibrate("confirm"); setRole(r); void updatePrefs({ role: r }); setOn("name"); }}>
              <Bean role={r} face={face(r)} size={148} look={step === "code" && r === mine ? 0 : undefined} act={r === mine ? { key: `${step}${called ? 1 : 0}${bad}`, do: step === "name" ? "hop" : step === "wait" ? ["wave", "think", "tap"] : step === "code" && bad ? "shake" : "nod" } : undefined} />
              <span className="u-h">{w(r === "bride" ? "pair.bride" : "pair.groom")}</span>
            </button>
          ))}
        </div>
        {step === "who" && <div className="w-old"><AppUpdateCard /></div>}
      </div>
      {step !== "who" && (
        <div className="w-sheet">
          <div className="u-stack" key={step}>
            {step === "name" && (
              <form className="u-stack" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; void updatePrefs({ myName: name.trim() }); setOn(typed ? "code" : "how"); }}>
                <input className="u-field w-name" autoFocus autoComplete="given-name" enterKeyHint="next" maxLength={30} value={name} placeholder={w("pair.name")} aria-label={w("pair.name")} onChange={(e) => setName(e.target.value)} />
                <button data-paper className="u-btn" disabled={!name.trim()}>{w("pair.next")}</button>
              </form>
            )}
            {step === "how" && (
              <>
                <button data-paper className="u-btn" disabled={busy} onClick={() => void start()}>{w("pair.start", { them: w(mine === "groom" ? "pair.her" : "pair.him") })}</button>
                <button data-paper className="u-btn u-btn-soft" onClick={() => setOn("code")}>{w("pair.have")}</button>
              </>
            )}
            {step === "code" && (
              <form className="u-stack" onSubmit={(e) => { e.preventDefault(); if (full) void enter(typed); }}>
                <label className="w-code" key={bad} data-bad={(bad > 0 && full) || undefined}>
                  <input ref={field} dir="ltr" autoFocus autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go" value={dashed(typed)} aria-label={w("pair.code")}
                    onChange={(e) => { const it = bare(e.target.value); setTyped(it); if (it.length === LONG && it !== typed) void enter(it); }} />
                  <Tiles code={typed} at={busy ? undefined : typed.length} />
                </label>
                <button data-paper className="u-btn" disabled={busy || !full}>{w("pair.join")}</button>
              </form>
            )}
            {step === "wait" && (
              <>
                <button data-paper className="w-code" disabled={!code} aria-label={code ?? undefined} onClick={() => code && void copy(code)}><Tiles code={bare(code ?? "")} /></button>
                <button data-paper className="u-btn" disabled={!code} onClick={() => void send()}>{w("pair.share")}</button>
                <div className="w-more"><button data-paper className="u-btn u-btn-soft" onClick={() => setOn("code")}>{w("pair.have")}</button><button data-paper className="u-btn u-btn-soft" onClick={() => void tryIt(async () => { setCode(null); keep(await newCode("partner")); })}>{w("pair.new")}</button></div>
                <p className="u-quiet">{w("pair.lasts")}</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const FIELD = [-70, 0, 530, 440] as const, PLACE = { mid: 195, ground: 414, apart: 78, size: 1.5 };
/** The moment the second phone is in, on both of them: the one who slept is awake, and it's theirs from here. */
export function Met({ onDone }: { onDone: () => void }) {
  const { w, name, me, myRole, theirRole, dir } = useUs();
  const [bye, setBye] = useState(false), done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => { vibrate("done"); const a = setTimeout(() => setBye(true), 3600); return () => clearTimeout(a); }, []);
  useEffect(() => { if (!bye) return; const a = setTimeout(() => done.current(), 260); return () => clearTimeout(a); }, [bye]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") setBye(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [left, right] = dir === "rtl" ? [myRole, theirRole] : [theirRole, myRole];
  return (
    <div className="u w-met" role="status" data-bye={bye || undefined} onClick={() => setBye(true)}>
      <h2 className="u-big u-pop u-live"><bdi>{w("pair.both", { a: me?.name ?? "", b: name })}</bdi></h2>
      <p className="u-h">{w("pair.met")}</p>
      <svg className="w-hill" viewBox="0 0 390 200" preserveAspectRatio="none" aria-hidden><path d="M0 62Q195-34 390 62V200H0Z" fill="var(--u-grass)" /></svg>
      <div className="w-hug"><Duo box={FIELD} at={PLACE} left={left} right={right} faces={["laugh", "laugh"]} moments={false} as={Ending} tune={(d) => { const e = d as Ending; e.both = true; e.start(); }} /></div>
    </div>
  );
}
