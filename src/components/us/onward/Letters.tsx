"use client";
import { useEffect, useState } from "react";
import { addDays, dateFormat, formatDay } from "@/lib/dates";
import { useDraft } from "@/lib/drafts";
import { dropLetter, formatLetterCountdown, goesAt, putLetter, waitingLetters, whens, type When } from "@/lib/duo/letters";
import type { LaterNote } from "@/lib/duo/types";
import { burst } from "@/lib/burst";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { Icon, type IconName } from "../../Icon";
import { nextTabId } from "../../Segments";
import { vibrate } from "../../ui";
import { Letter } from "../night/art";
import { Over } from "../parts";
import type { Us } from "../useUs";

const ART: Record<When, IconName> = { tomorrow: "sunrise", wedding: "heart", year: "cookie", own: "clock" };
const STARTS = ["later.s1", "later.s2", "later.s3"] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = (us: Us, d: Date) => (Number.isFinite(d.getTime()) ? dateFormat(us.lang === "ar" ? "ar-IQ-u-nu-latn" : "en-US", { hour: "numeric", minute: "2-digit" }).format(d) : "");

/** Written today, read some other day. The other one hears nothing of it until it arrives. */
export function Letters({ us, close }: { us: Us; close: () => void }) {
  const { s, w, wt, today, wedding, myRole, dir } = us;
  const [text, setText] = useDraft("letter");
  const [edit, setEdit] = useState<LaterNote | null>(null);
  const [mine, setMine] = useState("");
  const [when, setWhen] = useState<When>("tomorrow");
  const [day, setDay] = useState(() => addDays(today, 7));
  const [time, setTime] = useState("20:00");
  const [now, setNow] = useState(0);
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const id = setInterval(tick, 30_000); return () => clearInterval(id); }, []);
  const list = waitingLetters(s.letters, wedding, now);
  const choices = whens(today, wedding);
  const at = when === "own" ? new Date(`${day}T${time}:00`) : (choices.find((c) => c.k === when)?.at ?? null);
  const atValid = when === "wedding" || (at !== null && Number.isFinite(at.getTime()));
  const body = edit ? mine : text, late = at !== null && Number.isFinite(at.getTime()) && now > 0 && at.getTime() <= now;
  const start = (l: LaterNote) => {
    const d = goesAt(l, wedding);
    vibrate("tick");
    setEdit(l); setMine(l.body); setWhen(l.at ? "own" : "wedding");
    if (d) { setDay(local(d)); setTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`); }
    document.querySelector(".u-over")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const said = (l: LaterNote) => {
    const d = goesAt(l, wedding);
    return !l.at ? w("later.wedding") : d ? `${formatDay(local(d), { weekday: "short", day: "numeric", month: "long", ...(d.getFullYear() !== +today.slice(0, 4) ? { year: "numeric" } : {}) })}, ${clock(us, d)}` : "";
  };
  const saveLetter = (sealHost?: Element | null) => {
    if (!body.trim() || !atValid || late) return;
    vibrate("done");
    if (sealHost) burst(sealHost.querySelector(".l-seal"), myRole, 14);
    void putLetter(body, when === "wedding" ? null : at, edit?.id);
    if (edit) setEdit(null); else setText("");
    toast("", w("later.saved"));
  };
  return (
    <Over title={w("later")} onClose={close}>
      <form className="l-one" onSubmit={(e) => {
        e.preventDefault();
        saveLetter(e.currentTarget);
      }}>
        <div className="l-paper st-paper" data-paper>
          <textarea
            dir="auto"
            maxLength={2000}
            value={body}
            placeholder={wt("later.write")}
            aria-label={wt("later.write")}
            onChange={(e) => (edit ? setMine : setText)(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                saveLetter(e.currentTarget.closest("form"));
              } else if (e.key === "Escape" && edit) {
                e.preventDefault();
                setEdit(null);
              }
            }}
          />
          {!body.trim() && <span className="l-starts">{STARTS.map((k) => <button key={k} type="button" onClick={(e) => { vibrate("tick"); const box = e.currentTarget.closest(".l-paper")?.querySelector("textarea"); (edit ? setMine : setText)(`${w(k)} `); setTimeout(() => { box?.focus(); box?.setSelectionRange(box.value.length, box.value.length); }); }}>{w(k)}…</button>)}</span>}
          <span className="l-seal" aria-hidden><Letter role={myRole} size={64} /></span>
        </div>
        {body.length > 0 && <small className="u-quiet u-num" dir="ltr" style={{ alignSelf: "flex-end" }}>{body.length}/2000</small>}
        <div
          className="l-when"
          role="radiogroup"
          onKeyDown={(e) => {
            const next = nextTabId(choices.map((c) => c.k), when, e.key, dir === "rtl");
            if (next) {
              e.preventDefault();
              vibrate("tick");
              setWhen(next);
            }
          }}
        >
          {choices.map((c) => <button key={c.k} type="button" role="radio" aria-checked={when === c.k} onClick={() => { vibrate("tick"); setWhen(c.k); }}><Icon name={ART[c.k]} className="size-6" /><b>{w(`later.${c.k}`)}</b></button>)}
        </div>
        {when === "own" && (
          <div className="l-pick u-pop">
            <label className="j-day"><Icon name="calendar" className="size-6" /><span className="u-grow">{formatDay(day, { day: "numeric", month: "long", year: "numeric" })}</span><input type="date" min={today} value={day} aria-label={w("thing.day")} onChange={(e) => e.target.value && setDay(e.target.value)} /></label>
            <label className="j-day"><Icon name="clock" className="size-6" /><span className="u-grow">{clock(us, new Date(`${day}T${time}:00`))}</span><input type="time" value={time} aria-label={w("later.own")} onChange={(e) => e.target.value && setTime(e.target.value)} /></label>
          </div>
        )}
        {late && <p style={{ color: "var(--u-coral)", fontWeight: 700 }}>{w("later.gone")}</p>}
        <button className="u-btn" disabled={!body.trim() || !atValid || late}><Icon name="mail" className="size-6" />{w("later.save")}</button>
        {edit ? <button type="button" className="u-btn u-btn-soft" onClick={() => setEdit(null)}>{w("cancel")}</button> : <p className="u-quiet" style={{ textAlign: "center" }}>{wt("later.secret")}</p>}
      </form>
      {list.length > 0 && (
        <section className="l-list">
          <h2 className="u-h2">{w("later.wait")}</h2>
          {list.map((l) => {
            const eta = formatLetterCountdown(goesAt(l, wedding)?.getTime() ?? NaN, now, us.lang);
            return (
              <div key={l.id} className="l-row st-paper" data-paper data-on={edit?.id === l.id || undefined}>
                <button className="u-grow" onClick={() => start(l)}>
                  <b style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }}>
                    <span>{said(l)}</span>
                    {eta && <span className="st-pill u-num" style={{ fontSize: "0.72rem", minHeight: "1.6rem", padding: "0.1rem 0.5rem" }}>{eta}</span>}
                  </b>
                  <small dir="auto">{l.body}</small>
                </button>
                <button className="u-round" aria-label={w("delete")} onClick={() => { vibrate("off"); if (edit?.id === l.id) setEdit(null); void dropLetter(l.id); offerUndo(said(l), () => putLetter(l.body, l.at ? new Date(l.at) : null)); }}><Icon name="trash" className="size-5" /></button>
              </div>
            );
          })}
        </section>
      )}
    </Over>
  );
}
