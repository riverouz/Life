"use client";

import { setFem } from "@/lib/i18n";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { addHabit, HABIT_SUGGESTIONS, logWeight, updateSettings } from "@/lib/actions";
import type { Settings } from "@/lib/db";
import { db } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { applyLocale, displayName } from "@/lib/i18n";
import { falconOutfit } from "@/lib/journey";
import { falconReact } from "@/lib/mascot";
import { normalizePrefs, type Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { WHATS_NEW_ID } from "./WhatsNew";
import { HeroArt, heroSkyAt } from "./clean/HeroArt";
import { readNum } from "@/lib/num";

const SEEN = "welcome";

/** True once we know this phone hasn't met Saqr yet. Undefined-safe: false while loading. */
export function useWelcomeDue(): boolean {
  const seen = useLiveQuery(async () => {
    const e = await db.entries.get("prefs");
    return e && !e.deleted ? normalizePrefs(e.data).seen.includes(SEEN) : false;
  }, []);
  return seen === false;
}

/** First open: Saqr says hello, learns your name, checks the date and the goal, then gets out of the way. */
export function Welcome({ settings, prefs, today }: { settings: Settings; prefs: Prefs; today: Day }) {
  const { t, lang, dir } = useI18n();
  const [step, setStep] = useState(0);
  const [sky] = useState(() => heroSkyAt(new Date().getHours()));
  const [name, setName] = useState(prefs.myName);
  const [date, setDate] = useState(settings.weddingDate);
  const [goal, setGoal] = useState(settings.goalWeightKg != null ? String(settings.goalWeightKg) : "");
  const [nowKg, setNowKg] = useState("");
  const falcon = prefs.falconName.trim() || t("falcon.name");
  const left = Math.max(0, daysBetween(today, date));
  const have = useLiveQuery(async () => new Set((await db.habits.toArray()).filter((h) => !h.archived).map((h) => h.name.toLowerCase())), []);
  const starters = HABIT_SUGGESTIONS.filter((s) => !have?.has(s.name.toLowerCase()));
  const [picked, setPicked] = useState<string[]>([]);

  const go = (n: number) => {
    vibrate("tick");
    setStep(n);
  };
  const saveName = () => {
    void updatePrefs({ myName: name.trim().slice(0, 24) });
    go(2);
  };
  const saveGoals = () => {
    const kg = readNum(goal);
    const now = readNum(nowKg);
    const nowOk = nowKg.trim() !== "" && Number.isFinite(now) && now >= 20 && now <= 400;
    const rounded = Math.round(now * 10) / 10;
    void (async () => {
      // One settings write, so nothing races. The first weigh-in is the plan's starting line.
      const first = nowOk && (await db.weights.filter((w) => !w.deleted).count()) === 0;
      await updateSettings({
        weddingDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : settings.weddingDate,
        goalWeightKg: goal.trim() === "" ? settings.goalWeightKg : Number.isFinite(kg) && kg >= 20 && kg <= 400 ? Math.round(kg * 10) / 10 : settings.goalWeightKg,
        ...(first ? { startWeightKg: rounded } : {}),
      });
      if (nowOk) await logWeight(today, rounded);
    })();
    go(3);
  };
  const saveHabits = () => {
    const chosen = starters.filter((s) => picked.includes(s.name));
    void (async () => {
      for (const s of chosen) await addHabit(s, today);
    })();
    go(4);
  };
  const finish = () => {
    vibrate("done");
    void (async () => {
      // On a brand-new phone everything is new, so skip the "what's new" list.
      const fresh = (await db.habitLogs.count()) === 0 && (await db.sets.count()) === 0;
      await updatePrefs((p) => ({ seen: [...new Set([...p.seen, SEEN, ...(fresh ? [WHATS_NEW_ID] : [])])] }));
    })();
    falconReact("pet");
  };

  return (
    <div className="welcome wl" role="dialog" aria-modal="true" aria-label={t("wel.aria")}>
      <div className="wl-scene" data-sky={sky} aria-hidden>
        <HeroArt sky={sky} rtl={dir === "rtl"} />
        <div key={`f${step}`} className="wl-saqr fly-in">
          <Falcon mood={step === 4 ? "cheer" : step === 2 ? "focus" : "happy"} outfit={falconOutfit(left)} size={step === 0 ? 132 : 108} hop={step} hat={prefs.accessory} />
        </div>
      </div>
      <div className="welcome-dots" aria-hidden>
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} data-on={n === step ? "1" : n < step ? "past" : "0"} />
        ))}
      </div>
      <div key={step} className="welcome-step">

        {step === 0 && (
          <>
            <h2 className="welcome-title">{t("wel.hi", { name: falcon })}</h2>
            <p className="welcome-body">{t("wel.hiBody", { date: formatDay(settings.weddingDate, { day: "numeric", month: "long", year: "numeric" }) })}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {(["en", "ar"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => {
                    vibrate("tick");
                    applyLocale(code);
                    void updateSettings({ language: code });
                  }}
                  className={`press welcome-pill ${lang === code ? "is-on" : ""}`}
                >
                  {code === "en" ? "English" : "العربية"}
                </button>
              ))}
            </div>
            <p className="mt-4 text-[0.8125rem] font-semibold opacity-80">{t("wel.who")}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(["groom", "bride"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={prefs.role === r}
                  onClick={() => {
                    vibrate("tick");
                    setFem(r === "bride");
                    void updatePrefs({ role: r });
                  }}
                  className={`press welcome-pill ${prefs.role === r ? "is-on" : ""}`}
                >
                  {t(r === "bride" ? "wel.bride" : "wel.groom")}
                </button>
              ))}
            </div>
            <button type="button" autoFocus className="press welcome-go" onClick={() => go(1)}>
              {t("wel.start")}
            </button>
            <button type="button" className="press welcome-back" onClick={finish}>
              {t("wel.skipAll")}
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="welcome-title">{t("wel.name")}</h2>
            <p className="welcome-body">{t("wel.nameBody")}</p>
            <input dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveName()}
              autoFocus
              maxLength={24}
              autoComplete="given-name"
              placeholder={t("fal.myNamePh")}
              aria-label={t("wel.name")}
              className="welcome-input"
            />
            <button type="button" className="press welcome-go" onClick={saveName}>
              {name.trim() ? t("wel.next") : t("wel.skip")}
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="welcome-title">{t("wel.goals")}</h2>
            <p className="welcome-body">{t("wel.goalsBody")}</p>
            <label className="welcome-field">
              <span>{t("set.wedding")}</span>
              <input type="date" value={date} min={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="welcome-input" />
            </label>
            <label className="welcome-field">
              <span>
                {t("wel.now")} <em>{t("set.optional")}</em>
              </span>
              <span className="relative block">
                <input
                  inputMode="decimal"
                  value={nowKg}
                  onChange={(e) => setNowKg(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
                  placeholder={String(settings.startWeightKg)}
                  className="welcome-input pe-12"
                />
                <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-[0.9375rem] font-bold opacity-70">{t("unit.kg")}</span>
              </span>
            </label>
            <label className="welcome-field">
              <span>
                {t("set.goalW")} <em>{t("set.optional")}</em>
              </span>
              <span className="relative block">
                <input
                  inputMode="decimal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
                  placeholder={String(Math.round((readNum(nowKg) || settings.startWeightKg) * 0.9))}
                  className="welcome-input pe-12"
                />
                <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-[0.9375rem] font-bold opacity-70">{t("unit.kg")}</span>
              </span>
            </label>
            <button type="button" className="press welcome-go" onClick={saveGoals}>
              {t("wel.next")}
            </button>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="welcome-title">{t("wel.habits")}</h2>
            <p className="welcome-body">{t("wel.habitsBody")}</p>
            <div className="wl-habits mt-4 flex flex-wrap justify-center gap-2">
              {starters.map((s) => {
                const on = picked.includes(s.name);
                return (
                  <button
                    key={s.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      vibrate("tick");
                      setPicked((p) => (on ? p.filter((n) => n !== s.name) : [...p, s.name]));
                    }}
                    className={`press welcome-pill wl-habit ${on ? "is-on" : ""}`}
                  >
                    <span aria-hidden>{s.emoji}</span> <bdi>{displayName(s.name, lang)}</bdi>
                  </button>
                );
              })}
            </div>
            <button type="button" className="press welcome-go" onClick={saveHabits}>
              {picked.length ? t("wel.addN", { n: picked.length }) : t("wel.skip")}
            </button>
          </>
        )}

        {step === 4 && (
          <>
            <p className="wl-big figure tabular digit-roll mt-1 text-[4.5rem] leading-none font-extrabold tracking-[-0.05em]">{left}</p>
            <p className="text-[0.875rem] font-semibold text-ink-3">{t("hero.daysTo")}</p>
            <h2 className="welcome-title mt-1">{t(name.trim() ? "wel.ready" : "wel.readyNo", { name: name.trim() })}</h2>
            <ul className="welcome-tips">
              <li>
                <span aria-hidden>🐱</span>
                {t("wel.tip1", { name: falcon })}
              </li>
              <li>
                <span aria-hidden>✅</span>
                {t("wel.tip2")}
              </li>
              <li>
                <span aria-hidden>🗓️</span>
                {t("wel.tip3")}
              </li>
            </ul>
            <button type="button" autoFocus className="press welcome-go" onClick={finish}>
              {t("wel.fly")}
            </button>
          </>
        )}

        {step > 0 && step < 4 && (
          <button type="button" className="press welcome-back" onClick={() => go(step - 1)}>
            {t("wel.back")}
          </button>
        )}
      </div>
    </div>
  );
}
