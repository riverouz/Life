"use client";
import { useBackClose } from "../ui";
import { useEffect, useState } from "react";
import { updatePrefs } from "@/lib/entries";
import { begin, join, newCode, peekDuo, refresh } from "@/lib/duo/store";
import type { Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { Bean } from "./Bean";
import { useUs, type Us } from "./useUs";

/** From nothing to two phones: who you are, your name, then a code one way or the other. */
export function Pair() {
  const us = useUs();
  const { w, lang, s, tryIt, wedding, myRole } = us;
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [step, setStep] = useState<"who" | "name" | "how" | "code">("who");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useBackClose(s.phase !== "alone" && step !== "who", () => setStep(step === "code" && name.trim() ? "how" : step === "name" ? "who" : "name"), step);
  const r = role ?? myRole;
  const partner: Role = r === "groom" ? "bride" : "groom";
  const tone = r === "bride" ? "u-sun" : "u-blue";

  // A link from the partner carries the code: /?join=ABCD-EFGH
  useEffect(() => {
    const got = new URLSearchParams(window.location.search).get("join");
    if (got && /^[A-Za-z0-9-]{8,9}$/.test(got)) setTimeout(() => setCode(got.toUpperCase()), 0);
  }, []);

  if (s.phase === "alone") return <Waiting />;
  const go = async (job: () => Promise<void>) => {
    setBusy(true);
    await tryIt(job);
    setBusy(false);
  };

  return (
    <div className="u" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", padding: "calc(env(safe-area-inset-top) + 2.5rem) 1.25rem var(--u-dock-clear)" }}>
      {step === "who" && (
        <>
          <AppUpdateCard />
          <h1 className="u-big" style={{ fontSize: "calc(clamp(2.5rem, 12vw, 3.25rem) * var(--zh))", marginBottom: 28 }}>{w("pair.who")}</h1>
          <div style={{ display: "grid", gap: 14, flex: 1, gridTemplateRows: "1fr 1fr" }}>
            {(["bride", "groom"] as const).map((x) => (
              <button key={x} className={`u-tile ${x === "bride" ? "u-sun" : "u-blue"}`} style={{ display: "flex", alignItems: "center", gap: 20, minHeight: 190, borderRadius: 40, paddingInline: 28 }} onClick={() => { setRole(x); void updatePrefs({ role: x }); setStep("name"); }}>
                <Bean role={x} face={x === "bride" ? "wink" : "happy"} size={124} />
                <span className="u-h">{w(x === "bride" ? "pair.bride" : "pair.groom")}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {step === "name" && (
        <form className="u-stack" style={{ marginBlock: "auto" }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) { void updatePrefs({ myName: name.trim() }); setStep(code ? "code" : "how"); } }}>
          <div style={{ display: "grid", justifyItems: "center" }}><Bean role={r} face={name.trim() ? "laugh" : "look"} size={150} touch act={{ key: String(!!name.trim()), do: "hop" }} /></div>
          <input className="u-field" style={{ textAlign: "center", fontSize: "calc(1.75rem * var(--zh))", fontWeight: 800, minHeight: 72, borderRadius: 36 }} autoFocus maxLength={30} value={name} placeholder={w("pair.name")} aria-label={w("pair.name")} onChange={(e) => setName(e.target.value)} />
          <button className="u-btn" disabled={!name.trim()}>{w("pair.next")}</button>
        </form>
      )}
      {step === "how" && (
        <div className="u-stack" style={{ marginBlock: "auto" }}>
          <div className={tone} style={{ borderRadius: 40, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 6, paddingTop: 34, overflow: "hidden", marginBottom: 12 }}>
            <Bean role={r} face="calm" look={3} size={128} /><span style={{ opacity: 0.32 }}><Bean role={partner} face="sleep" size={128} /></span>
          </div>
          <button className="u-btn" disabled={busy} onClick={() => void go(() => begin({ name: name.trim(), role: r, lang, wedding }))}>{w("pair.start", { them: w(partner === "bride" ? "pair.her" : "pair.him") })}</button>
          <button className="u-btn u-btn-soft" onClick={() => setStep("code")}>{w("pair.have")}</button>
        </div>
      )}
      {step === "code" && <CodeForm us={us} code={code} setCode={setCode} name={name.trim()} role={r} back={() => setStep("how")} />}
    </div>
  );
}

/** The partner's code goes in here. */
function CodeForm({ us, code, setCode, name, role, back }: { us: Us; code: string; setCode: (c: string) => void; name: string; role: Role; back: () => void }) {
  const { w, lang, tryIt } = us;
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    await tryIt(() => join({ code, name, role, lang }));
    setBusy(false);
  };
  return (
    <form className="u-stack" style={{ marginBlock: "auto" }} onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <h1 className="u-h" style={{ textAlign: "center" }}>{w("pair.code")}</h1>
      <input className="u-field" dir="ltr" style={{ textAlign: "center", fontSize: "calc(2rem * var(--zh))", fontWeight: 800, minHeight: 80, borderRadius: 40, letterSpacing: "0.04em", textTransform: "uppercase", paddingInline: 12 }} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={9} value={code} placeholder="ABCD-2345" aria-label={w("pair.code")} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <button className="u-btn" disabled={busy || code.replace(/[^A-Z0-9]/g, "").length !== 8}>{w("pair.join")}</button>
      <button type="button" className="u-btn u-btn-soft" onClick={back}>{w("back")}</button>
    </form>
  );
}

const SENT = "life-pair-code";
/** The code this phone already gave out: opening the app again must not change it. */
function keptCode(couple: string | undefined): string | null {
  try {
    const k = JSON.parse(localStorage.getItem(SENT) ?? "null") as { code: string; couple: string; at: number } | null;
    return k && k.couple === couple && Date.now() - k.at < 23 * 3600_000 ? k.code : null;
  } catch {
    return null;
  }
}

/** Paired with nobody yet: the code, big, a way to send it, and a way to type the other one. */
function Waiting() {
  const us = useUs();
  const { w, tryIt, myRole, theirRole, me, s } = us;
  const couple = s.couple?.id;
  const [code, setCode] = useState<string | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  useBackClose(typed !== null, () => setTyped(null));
  const fresh = async () => {
    const got = await newCode("partner");
    setCode(got);
    if (couple) localStorage.setItem(SENT, JSON.stringify({ code: got, couple, at: Date.now() }));
  };
  useEffect(() => {
    if (!couple) return;
    const id = setTimeout(() => {
      const kept = keptCode(couple);
      if (kept) setCode(kept);
      else void newCode("partner").then((got) => { setCode(got); localStorage.setItem(SENT, JSON.stringify({ code: got, couple, at: Date.now() })); }).catch(() => {});
    }, 0);
    return () => clearTimeout(id);
  }, [couple]);
  useEffect(() => {
    const id = setInterval(() => peekDuo().phase === "alone" && refresh(["members", "couple"], 0), 6000);
    return () => clearInterval(id);
  }, []);
  const send = async () => {
    // The app itself, not the site: a phone that pairs in a browser tab gets no widget.
    const link = `${window.location.origin}/life.apk`;
    const text = w("pair.msg", { link, code: code ?? "" });
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast("", w("pair.copied"));
      }
    } catch {}
  };
  if (typed !== null)
    return (
      <div className="u" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", padding: "2.5rem 1.25rem var(--u-dock-clear)" }}>
        <CodeForm us={us} code={typed} setCode={setTyped} name={me?.name ?? ""} role={myRole} back={() => setTyped(null)} />
      </div>
    );
  return (
    <div className="u" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, padding: "calc(env(safe-area-inset-top) + 1.25rem) 1.25rem calc(env(safe-area-inset-bottom) + 7.75rem)", textAlign: "center" }}>
      <div className="u-skybg" style={{ borderRadius: 40, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 6, paddingTop: 28, overflow: "hidden" }}>
        <Bean role={theirRole} face="sleep" size={108} className="u-ghost" /><Bean role={myRole} face="look" look={-3} size={108} touch act={{ key: 1, do: ["wave", "think", "tap"] }} />
      </div>
      <h1 className="u-h">{w("pair.wait")}</h1>
      <p className="u-big u-num" dir="ltr" style={{ fontSize: "calc(clamp(2.5rem, 13vw, 3.5rem) * var(--zh))", minHeight: "1em", whiteSpace: "nowrap", letterSpacing: 0, userSelect: "text", WebkitUserSelect: "text" }}>{code ?? "····-····"}</p>
      <p className="u-quiet">{w("pair.lasts")}</p>
      <button className="u-btn" disabled={!code} onClick={() => void send()}>{w("pair.share")}</button>
      <button className="u-btn u-btn-soft" onClick={() => setTyped("")}>{w("pair.have")}</button>
      <button style={{ alignSelf: "center", minHeight: 44, paddingInline: 16, fontWeight: 700, color: "var(--u-ink-2)" }} onClick={() => void tryIt(fresh)}>{w("pair.new")}</button>
    </div>
  );
}
