"use client";
import { useEffect, useState } from "react";
import { updatePrefs } from "@/lib/entries";
import { begin, join, newCode, peekDuo, refresh } from "@/lib/duo/store";
import type { Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { AppUpdateCard } from "../today/AppUpdateCard";
import { Bean } from "./Bean";
import { useUs } from "./useUs";

/** From nothing to two phones: who you are, your name, then a code one way or the other. */
export function Pair() {
  const us = useUs();
  const { w, lang, s, tryIt, wedding, myRole } = us;
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [step, setStep] = useState<"who" | "name" | "how" | "code">("who");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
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
    <div className="u" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", padding: "calc(env(safe-area-inset-top) + 2.5rem) 1.25rem 7.5rem" }}>
      {step === "who" && (
        <>
          <AppUpdateCard />
          <h1 className="u-big" style={{ fontSize: "clamp(2.5rem, 12vw, 3.25rem)", marginBottom: 28 }}>{w("pair.who")}</h1>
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
          <div style={{ display: "grid", justifyItems: "center" }}><Bean role={r} face={name.trim() ? "laugh" : "look"} size={150} className="u-hop" key={String(!!name.trim())} /></div>
          <input className="u-field" style={{ textAlign: "center", fontSize: "1.75rem", fontWeight: 800, minHeight: 72, borderRadius: 36 }} autoFocus maxLength={30} value={name} placeholder={w("pair.name")} aria-label={w("pair.name")} onChange={(e) => setName(e.target.value)} />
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
      {step === "code" && (
        <form className="u-stack" style={{ marginBlock: "auto" }} onSubmit={(e) => { e.preventDefault(); void go(() => join({ code, name: name.trim(), role: r, lang })); }}>
          <h1 className="u-h" style={{ textAlign: "center" }}>{w("pair.code")}</h1>
          <input className="u-field" dir="ltr" style={{ textAlign: "center", fontSize: "2rem", fontWeight: 800, minHeight: 80, borderRadius: 40, letterSpacing: "0.06em", textTransform: "uppercase" }} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={9} value={code} placeholder="ABCD-2345" aria-label={w("pair.code")} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="u-btn" disabled={busy || code.replace(/[^A-Z0-9]/g, "").length !== 8}>{w("pair.join")}</button>
          <button type="button" className="u-btn u-btn-soft" onClick={() => setStep("how")}>{w("back")}</button>
        </form>
      )}
    </div>
  );
}

/** Paired with nobody yet: the code, big, and a way to send it. */
function Waiting() {
  const { w, tryIt, myRole, theirRole } = useUs();
  const [code, setCode] = useState<string | null>(null);
  const fresh = () => void tryIt(async () => setCode(await newCode("partner")));
  useEffect(() => {
    void newCode("partner").then(setCode).catch(() => {});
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
  return (
    <div className="u" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center", gap: 18, padding: "2.5rem 1.25rem 7.5rem", textAlign: "center" }}>
      <div className="u-skybg" style={{ borderRadius: 40, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 6, paddingTop: 40, overflow: "hidden" }}>
        <Bean role={theirRole} face="sleep" size={132} className="u-ghost" /><Bean role={myRole} face="look" look={-3} size={132} />
      </div>
      <h1 className="u-h">{w("pair.wait")}</h1>
      <p className="u-big u-num" dir="ltr" style={{ fontSize: "clamp(2.5rem, 13vw, 3.5rem)", minHeight: "1em", letterSpacing: "0.01em", userSelect: "text", WebkitUserSelect: "text" }}>{code ?? "····-····"}</p>
      <p className="u-quiet">{w("pair.lasts")}</p>
      <button className="u-btn" disabled={!code} onClick={() => void send()}>{w("pair.share")}</button>
      <button className="u-btn u-btn-soft" onClick={fresh}>{w("pair.new")}</button>
    </div>
  );
}
