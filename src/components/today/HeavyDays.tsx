"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { heavyStretch } from "@/lib/care";
import { addDays, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { useCheckins } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Button, Card } from "../ui";

/** After three heavy days in a row: a kind word and two small things to try. Hidden for the day once closed. */
export function HeavyDaysCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const router = useRouter();
  const checkins = useCheckins();
  const key = `life-heavy-${today}`;
  const [gone, setGone] = useState(false);
  if (!checkins || gone || !heavyStretch(checkins.moods, today, addDays)) return null;
  if (typeof window !== "undefined" && localStorage.getItem(key) === "1") return null;
  const hide = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setGone(true);
  };
  const go = () => {
    vibrate("tap");
    try {
      sessionStorage.setItem("seg-plan", "calm");
    } catch {}
    hide();
    router.push("/plan");
  };
  return (
    <Card className="heavy-card animate-rise">
      <div className="flex items-start gap-3">
        <Falcon mood="worried" size={58} />
        <div className="min-w-0 flex-1">
          <p className="text-[1rem] font-bold leading-snug">{t("heavy.title")}</p>
          <p className="mt-1 text-[0.875rem] leading-snug text-ink-2">{t("heavy.body")}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={go}>
          {t("heavy.try")}
        </Button>
        <Button variant="ghost" className="flex-1" onClick={hide}>
          {t("heavy.later")}
        </Button>
      </div>
    </Card>
  );
}
