"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { setDateLocale } from "./dates";
import { useSettings } from "./hooks";
import { applyLocale, getFem, getStoredLang, subscribeFem, subscribeLang, t, type Key, type Lang } from "./i18n";

export function useI18n() {
  const settings = useSettings();
  const stored = useSyncExternalStore(subscribeLang, getStoredLang, () => "en" as Lang);
  const lang: Lang = settings?.language === "ar" || settings?.language === "en" ? settings.language : stored;
  // Set before this render formats any date, so a language switch doesn't leave dates in the old one.
  setDateLocale(lang);

  useEffect(() => {
    applyLocale(lang);
  }, [lang]);

  const female = useSyncExternalStore(subscribeFem, getFem, () => false);
  const translate = useCallback((key: Key, vars?: Record<string, string | number>) => t(lang, key, vars, female), [lang, female]);

  return {
    lang,
    dir: lang === "ar" ? ("rtl" as const) : ("ltr" as const),
    t: translate,
  };
}
