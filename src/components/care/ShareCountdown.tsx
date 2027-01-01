"use client";

import { useState } from "react";
import type { Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { usePrefs } from "@/lib/hooks";
import { shareLink } from "@/lib/shareLink";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Button } from "../ui";

/**
 * A link for someone else: days left, the date and the wedding-day plan. The link is only
 * made when you tap Share, it holds nothing else, and nothing is stored or published.
 */
export function ShareCountdownCard({ wedding }: { wedding: Day }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const [title, setTitle] = useState("");
  const plan = [...prefs.timeline].sort((a, b) => a.time.localeCompare(b.time)).map((r) => [r.time, r.label] as [string, string]);
  const buildUrl = () => shareLink({ d: wedding, ...(title.trim() ? { n: title.trim() } : {}), l: lang === "ar" ? "ar" : "en", p: plan });
  const copyUrl = async () => {
    vibrate("tap");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(buildUrl());
      toast("🔗", t("shw.copied"));
    } catch {
      toast("⚠️", t("shw.fail"));
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-[0.9375rem] text-ink-2">{t("shw.body", { n: plan.length })}</p>
      <div>
        <input
          dir="auto"
          value={title}
          maxLength={40}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && title) {
              e.preventDefault();
              setTitle("");
            } else if (e.key === "Enter") {
              e.preventDefault();
              void copyUrl();
            }
          }}
          placeholder={t("shw.titlePh")}
          aria-label={t("shw.titlePh")}
          className="min-h-12 w-full rounded-2xl border border-line bg-sunken px-4 text-base outline-none focus:border-accent"
        />
        {title.length > 0 && <p className="mt-1 text-end text-[0.75rem] text-ink-3 tabular" dir="ltr">{title.length}/40</p>}
      </div>
      <Button
        className="w-full"
        onClick={async () => {
          vibrate("tap");
          const url = buildUrl();
          try {
            if (navigator.share) {
              await navigator.share({ title: t("shw.title"), url });
              return;
            }
          } catch (e) {
            if ((e as { name?: string }).name === "AbortError") return;
          }
          try {
            if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
            await navigator.clipboard.writeText(url);
            toast("🔗", t("shw.copied"));
          } catch {
            toast("⚠️", t("shw.fail"));
          }
        }}
      >
        {t("shw.btn")}
      </Button>
      <Button variant="soft" className="w-full" onClick={() => void copyUrl()}>
        {lang === "ar" ? "📋 انسخ الرابط" : "📋 Copy link"}
      </Button>
      <p className="text-[0.8125rem] text-ink-3">{t("shw.private")}</p>
    </div>
  );
}
