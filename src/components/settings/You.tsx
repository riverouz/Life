"use client";
import { useState, useSyncExternalStore } from "react";
import { updateSettings } from "@/lib/actions";
import { daysBetween, formatDay } from "@/lib/dates";
import { meOf, peekDuo, setRole } from "@/lib/duo/store";
import { updatePrefs } from "@/lib/entries";
import { feels, onFeel, setFeel } from "@/lib/feel";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useSettings, useToday } from "@/lib/hooks";
import { applyLocale, setFem, type Key } from "@/lib/i18n";
import { isFinalWeek } from "@/lib/journey";
import { onPeasMove, peasMove, setPeasMove } from "@/lib/peas";
import type { Prefs } from "@/lib/prefs";
import { getThemePref, setThemePref, type ThemePref } from "@/lib/theme";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Bean } from "../us/Bean";
import { NumberField, Toggle } from "./fields";

type Mode = "ramadan" | "travel" | "quiet";
const MODES: { id: Mode; emoji: string }[] = [{ id: "ramadan", emoji: "🌙" }, { id: "travel", emoji: "✈️" }, { id: "quiet", emoji: "🤫" }];
const FINAL = ["auto", "on", "off"] as const;
const noop = () => () => {};

/** Who this phone belongs to, the modes, the few numbers everything is measured against, and how it looks. */
export function You() {
  const { lang, t } = useI18n();
  const settings = useSettings();
  const prefs = usePrefs();
  const today = useToday();
  const theme0 = useSyncExternalStore(noop, getThemePref, () => "system" as ThemePref);
  const [picked, setPicked] = useState<ThemePref | null>(null);
  const moving = useSyncExternalStore(onPeasMove, peasMove, () => true);
  const moves = useSyncExternalStore(onFeel, () => feels("moves"), () => true);
  const buzz = useSyncExternalStore(onFeel, () => feels("buzz"), () => true);
  const clicks = useSyncExternalStore(onFeel, () => feels("clicks"), () => false);
  const [told, setTold] = useState<Mode | null>(null);
  if (!settings) return null;
  const theme = picked ?? theme0;
  const finalOn = isFinalWeek(today ? daysBetween(today, settings.weddingDate) : 999, prefs.finalWeek);
  const kg = t("unit.kg");
  return (
    <div className="u s-you">
      <div className="s-who" role="radiogroup" aria-label={t("wel.who")}>
        {(["groom", "bride"] as const).map((r) => (
          <button key={r} role="radio" aria-checked={prefs.role === r} data-role={r} onClick={() => { vibrate("tick"); if (prefs.role === r) return; if (meOf(peekDuo())) return void setRole(r); setFem(r === "bride"); void updatePrefs({ role: r }); }}>
            <Bean role={r} face={prefs.role === r ? "happy" : "calm"} size={96} bust /><b>{t(r === "bride" ? "wel.bride" : "wel.groom")}</b>
          </button>
        ))}
      </div>

      <h2 className="u-h2">{t("mode.title")}</h2>
      <div className="s-modes">
        {MODES.map((m) => (
          <button key={m.id} role="switch" aria-checked={prefs[m.id]} onClick={() => { vibrate("confirm"); setTold(prefs[m.id] ? null : m.id); void updatePrefs((p) => ({ [m.id]: !p[m.id] }) as Partial<Prefs>); }}>
            <i aria-hidden>{m.emoji}</i><b>{t(`mode.${m.id}` as Key)}</b>
          </button>
        ))}
        <button aria-checked={finalOn} role="switch" onClick={() => { vibrate("confirm"); void updatePrefs({ finalWeek: FINAL[(FINAL.indexOf(prefs.finalWeek) + 1) % 3] }); }}>
          <i aria-hidden>💍</i><b>{t("mode.final")}</b><small>{t(`mode.final.${prefs.finalWeek}` as Key)}</small>
        </button>
      </div>
      {told && prefs[told] && <p className="s-told">{t(`mode.${told}.sub` as Key)}</p>}
      {prefs.ramadan && (
        <div className="s-nums" data-two>
          {(["suhoor", "iftar"] as const).map((k) => (
            <label key={k} className="u-mist"><small>{t(`mode.${k}` as Key)}</small><b className="u-big u-num" dir="ltr">{prefs[k]}</b><input type="time" className="s-over" value={prefs[k]} aria-label={t(`mode.${k}` as Key)} onChange={(e) => e.target.value && void updatePrefs({ [k]: e.target.value } as Partial<Prefs>)} /></label>
          ))}
        </div>
      )}

      <h2 className="u-h2">{t("set.numbers")}</h2>
      <div className="s-nums">
        <label className="u-coral s-wide">
          <small>{t("set.wedding").replace("💍", "").trim()}</small>
          <b className="u-big">{formatDay(settings.weddingDate, { day: "numeric", month: "long" })}</b>
          <input type="date" className="s-over" value={settings.weddingDate} aria-label={t("set.wedding")} onChange={(e) => e.target.value && updateSettings({ weddingDate: e.target.value })} />
        </label>
        <label className="u-mist"><small>{t("set.startW")}</small><NumberField big value={settings.startWeightKg} suffix={kg} min={20} max={400} step={0.1} onSave={(v) => v != null && updateSettings({ startWeightKg: v })} /></label>
        <label className={prefs.role === "bride" ? "u-sun" : "u-blue"}><small>{t("set.goalW")}</small><NumberField big value={settings.goalWeightKg} suffix={kg} min={20} max={400} step={0.1} placeholder="–" onSave={(v) => updateSettings({ goalWeightKg: v })} /></label>
        <label className="u-mist"><small>{t("set.height")}</small><NumberField big value={settings.heightCm} suffix={t("unit.cm")} min={100} max={250} step={1} onSave={(v) => v != null && updateSettings({ heightCm: v })} /></label>
      </div>

      <h2 className="u-h2">{t("set.look")}</h2>
      <div className="s-looks" role="radiogroup" aria-label={t("set.look")}>
        {([["system", "set.auto"], ["light", "set.light"], ["dark", "set.dark"]] as const).map(([v, k]) => (
          <button key={v} role="radio" aria-checked={theme === v} onClick={() => { vibrate("tick"); setPicked(v); setThemePref(v); }}>
            <svg viewBox="0 0 96 64" aria-hidden>
              <Sky id={v} />
            </svg>
            <b>{t(k)}</b>
          </button>
        ))}
      </div>
      <div className="s-two" role="radiogroup" aria-label={t("set.lang")}>
        {(["ar", "en"] as const).map((code) => <button key={code} role="radio" aria-checked={lang === code} lang={code} onClick={() => { vibrate("tick"); applyLocale(code); void updateSettings({ language: code }); }}>{code === "en" ? "English" : "العربية"}</button>)}
      </div>

      <h2 className="u-h2">{t("set.feel")}</h2>
      {/* Each one answers in its own way the moment it's switched on. */}
      <div className="s-row"><Icon name="vibrate" className="size-7" /><b>{t("set.buzz")}</b><Toggle label={t("set.buzz")} checked={buzz} onChange={(v) => { setFeel("buzz", v); vibrate(v ? "on" : "off"); }} /></div>
      <div className="s-row"><Icon name="sound" className="size-7" /><b>{t("set.clicks")}</b><Toggle label={t("set.clicks")} checked={clicks} onChange={(v) => { setFeel("clicks", v); vibrate(v ? "on" : "off"); }} /></div>
      <div className="s-row"><Icon name="spark" className="size-7" /><b>{t("set.moves")}</b><Toggle label={t("set.moves")} checked={moves} onChange={(v) => setFeel("moves", v)} /></div>
      <div className="s-row"><Icon name="smile" className="size-7" /><b>{t("set.peas")}</b><Toggle label={t("set.peas")} checked={moving} onChange={setPeasMove} /></div>
      <div className="s-row"><Icon name="tape" className="size-7" /><b>{t("waist.show")}</b><Toggle label={t("waist.show")} checked={settings.showWaist !== false} onChange={(v) => updateSettings({ showWaist: v })} /></div>
    </div>
  );
}

/** The home sky by day, by night, or half of each. */
function Sky({ id }: { id: ThemePref }) {
  const half = (night: boolean, x: number, w: number) => (
    <svg x={x} width={w} height={64} viewBox={`${x} 0 ${w} 64`}>
      <rect width={96} height={64} fill={night ? "#25316a" : "#d8ecfb"} />
      <circle cx={night ? 72 : 24} cy={19} r={9} fill={night ? "#fff1c2" : "#ffd873"} />
      {night && [[54, 12], [86, 30], [60, 28]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={1.5} fill="#fff1c2" />)}
      <path d="M0 48Q30 36 56 44T96 40V64H0Z" fill={night ? "#3f8a6c" : "#8fd0a0"} />
    </svg>
  );
  return id === "system" ? <>{half(false, 0, 48)}{half(true, 48, 48)}</> : half(id === "dark", 0, 96);
}
