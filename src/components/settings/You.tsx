"use client";
import { clearPin, enablePin, isPinEnabled, normalizePinDigits } from "@/lib/appLock";
import { useState, useSyncExternalStore } from "react";
import { updateSettings } from "@/lib/actions";
import { formatDay } from "@/lib/dates";
import { meOf, peekDuo, setRole } from "@/lib/duo/store";
import { updatePrefs } from "@/lib/entries";
import { feels, onFeel, setFeel } from "@/lib/feel";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useSettings } from "@/lib/hooks";
import { applyLocale, setFem, type Key } from "@/lib/i18n";
import { onPeasMove, peasMove, setPeasMove } from "@/lib/peas";
import type { Prefs } from "@/lib/prefs";
import { getDensityPref, getThemePref, setDensityPref, setThemePref, type DensityPref, type ThemePref } from "@/lib/theme";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../Icon";
import { Bean } from "../us/Bean";
import { NumberField } from "./fields";

type Mode = "ramadan" | "travel" | "quiet";
const MODES: { id: Mode; emoji: string }[] = [{ id: "ramadan", emoji: "🌙" }, { id: "travel", emoji: "✈️" }, { id: "quiet", emoji: "🤫" }];
const noop = () => () => {};

/** Who this phone belongs to, the modes, the few numbers everything is measured against, and how it looks. */
export function You() {
  const { lang, t } = useI18n();
  const settings = useSettings();
  const prefs = usePrefs();
  const theme0 = useSyncExternalStore(noop, getThemePref, () => "system" as ThemePref);
  const [picked, setPicked] = useState<ThemePref | null>(null);
  const density0 = useSyncExternalStore(noop, getDensityPref, () => "cozy" as DensityPref);
  const [pickedDensity, setPickedDensity] = useState<DensityPref | null>(null);
  const moving = useSyncExternalStore(onPeasMove, peasMove, () => true);
  const moves = useSyncExternalStore(onFeel, () => feels("moves"), () => true);
  const buzz = useSyncExternalStore(onFeel, () => feels("buzz"), () => true);
  const clicks = useSyncExternalStore(onFeel, () => feels("clicks"), () => false);
  const [told, setTold] = useState<Mode | null>(null);
  if (!settings) return null;
  const theme = picked ?? theme0;
  const density = pickedDensity ?? density0;
  const kg = t("unit.kg");
  return (
    <div className="u s-you">
      <div className="s-who" role="radiogroup" aria-label={t("wel.who")}>
        {(["groom", "bride"] as const).map((r) => (
          <button key={r} role="radio" aria-checked={prefs.role === r} data-role={r} onClick={() => { vibrate("tick"); if (prefs.role === r) return; if (meOf(peekDuo())) return void setRole(r); setFem(r === "bride"); void updatePrefs({ role: r }); }}>
            <Bean role={r} face={prefs.role === r ? "happy" : "calm"} size={62} bust /><b>{t(r === "bride" ? "wel.bride" : "wel.groom")}</b>
          </button>
        ))}
      </div>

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
        {([["system", t("set.auto")], ["light", t("set.light")], ["dark", t("set.dark")], ["amoled", lang === "ar" ? "ليلي داكن" : "AMOLED"]] as const).map(([v, label]) => (
          <button key={v} role="radio" aria-checked={theme === v} onClick={() => { vibrate("tick"); setPicked(v); setThemePref(v); }}>
            <svg viewBox="0 0 96 64" aria-hidden>
              <Sky id={v} />
            </svg>
            <b>{label}</b>
          </button>
        ))}
      </div>
      <div className="s-two" role="radiogroup" aria-label={t("set.lang")}>
        {(["ar", "en"] as const).map((code) => <button key={code} role="radio" aria-checked={lang === code} lang={code} onClick={() => { vibrate("tick"); applyLocale(code); void updateSettings({ language: code }); }}>{code === "en" ? "English" : "العربية"}</button>)}
      </div>
      <div className="st-density-row" role="radiogroup" aria-label={lang === "ar" ? "كثافة العرض" : "Display density"}>
        {([
          ["compact", lang === "ar" ? "مضغوط" : "Compact"],
          ["cozy", lang === "ar" ? "مريح" : "Cozy"],
          ["large", lang === "ar" ? "كبير" : "Large"],
        ] as const).map(([v, label]) => (
          <button key={v} type="button" role="radio" aria-checked={density === v} onClick={() => { vibrate("tick"); setPickedDensity(v); setDensityPref(v); }}>{label}</button>
        ))}
      </div>

      <h2 className="u-h2">{t("mode.title")}</h2>
      <div className="s-modes">
        {MODES.map((m) => (
          <button key={m.id} role="switch" aria-checked={prefs[m.id]} onClick={() => { vibrate("confirm"); setTold(prefs[m.id] ? null : m.id); void updatePrefs((p) => ({ [m.id]: !p[m.id] }) as Partial<Prefs>); }}>
            <i aria-hidden>{m.emoji}</i><b>{t(`mode.${m.id}` as Key)}</b>
          </button>
        ))}
      </div>
      {told && prefs[told] && <p className="s-told">{t(`mode.${told}.sub` as Key)}</p>}
      {prefs.ramadan && (
        <div className="s-nums" data-two>
          {(["suhoor", "iftar"] as const).map((k) => (
            <label key={k} className="u-mist"><small>{t(`mode.${k}` as Key)}</small><b className="u-big u-num" dir="ltr">{prefs[k]}</b><input type="time" className="s-over" value={prefs[k]} aria-label={t(`mode.${k}` as Key)} onChange={(e) => e.target.value && void updatePrefs({ [k]: e.target.value } as Partial<Prefs>)} /></label>
          ))}
        </div>
      )}

      <h2 className="u-h2">{t("set.feel")}</h2>
      {/* Each one answers in its own way the moment it's switched on. */}
      <div className="s-feels">
        {([
          ["vibrate", "set.buzz", buzz, (v) => { setFeel("buzz", v); vibrate(v ? "on" : "off"); }],
          ["sound", "set.clicks", clicks, (v) => { setFeel("clicks", v); vibrate(v ? "on" : "off"); }],
          ["spark", "set.moves", moves, (v) => setFeel("moves", v)],
          ["smile", "set.peas", moving, setPeasMove],
          ["tape", "waist.show", settings.showWaist !== false, (v) => void updateSettings({ showWaist: v })],
        ] as [IconName, Key, boolean, (v: boolean) => void][]).map(([icon, k, on, set]) => (
          <button key={k} role="switch" aria-checked={on} onClick={() => set(!on)}><Icon name={icon} className="size-7" /><b>{t(k)}</b><i aria-hidden /></button>
        ))}
        <PinToggle />
      </div>
    </div>
  );
}

function PinToggle() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const [on, setOn] = useState(() => (typeof window !== "undefined" ? isPinEnabled() : false));
  const [asking, setAsking] = useState(false);
  const [draftPin, setDraftPin] = useState("");
  const toggle = () => {
    if (on) {
      clearPin();
      vibrate("off");
      setOn(false);
      setAsking(false);
      setDraftPin("");
    } else {
      vibrate("tap");
      setAsking((v) => !v);
      setDraftPin("");
    }
  };
  const savePin = async () => {
    if (draftPin.length !== 4) return;
    if (!(await enablePin(draftPin, "app"))) return;
    vibrate("done");
    setOn(true);
    setAsking(false);
    setDraftPin("");
  };
  return (
    <>
      <button role="switch" aria-checked={on} onClick={toggle}>
        <Icon name="lock" className="size-7" />
        <b>{ar ? "قفل التطبيق برمز" : "App PIN lock"}</b>
        <i aria-hidden />
      </button>
      {asking && !on && (
        <form
          className="st-paper"
          data-paper
          style={{ padding: "0.75rem", borderRadius: "1rem", display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", gridColumn: "1 / -1" }}
          onSubmit={(e) => {
            e.preventDefault();
            void savePin();
          }}
        >
          <input
            className="u-field u-num"
            type="password"
            inputMode="numeric"
            maxLength={4}
            dir="ltr"
            autoFocus
            value={draftPin}
            placeholder="0000"
            aria-label={ar ? "اختر رمز قفل من 4 أرقام" : "Choose a 4-digit PIN"}
            onChange={(e) => setDraftPin(normalizePinDigits(e.target.value))}
            style={{ flex: "1 1 6rem", textAlign: "center", letterSpacing: "0.3em" }}
          />
          <button type="submit" className="st-chip-btn" data-paper disabled={draftPin.length !== 4}>
            {ar ? "حفظ الرمز" : "Save PIN"}
          </button>
          <button type="button" className="st-chip-btn" data-paper onClick={() => { setAsking(false); setDraftPin(""); }}>
            {ar ? "إلغاء" : "Cancel"}
          </button>
        </form>
      )}
    </>
  );
}

/** The home sky by day, by night, AMOLED, or half of each. */
function Sky({ id }: { id: ThemePref }) {
  const half = (night: boolean, x: number, w: number, amoled = false) => (
    <svg x={x} width={w} height={64} viewBox={`${x} 0 ${w} 64`}>
      <rect width={96} height={64} fill={amoled ? "#000000" : night ? "#25316a" : "#d8ecfb"} />
      <circle cx={night ? 72 : 24} cy={19} r={9} fill={night ? "#fff1c2" : "#ffd873"} />
      {night && [[54, 12], [86, 30], [60, 28]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={1.5} fill="#fff1c2" />)}
      <path d="M0 48Q30 36 56 44T96 40V64H0Z" fill={amoled ? "#16241f" : night ? "#3f8a6c" : "#8fd0a0"} />
    </svg>
  );
  return id === "system" ? <>{half(false, 0, 48)}{half(true, 48, 48)}</> : half(id === "dark" || id === "amoled", 0, 96, id === "amoled");
}
