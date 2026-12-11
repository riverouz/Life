"use client";

import { useEffect, useMemo, useState } from "react";
import { addWater } from "@/lib/actions";
import { daysBetween, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { useEntries } from "@/lib/hooks";
import { weekStartOf } from "@/lib/insights";
import { falconReact } from "@/lib/mascot";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, Sheet } from "../ui";

const WAIT = 10 * 60;

/** "I want something" gets a 10-minute wait, a glass of water and a pep talk before it gets a snack. */
export function Craving({ today }: { today: Day }) {
  const { t } = useI18n();
  const cravings = useEntries("craving");
  const [open, setOpen] = useState(false);
  const [secs, setSecs] = useState(WAIT);
  const [drank, setDrank] = useState(false);
  const [done, setDone] = useState<"won" | "ate" | null>(null);
  const [startId, setStartId] = useState(0);

  useEffect(() => {
    if (!open || done) return;
    const id = window.setInterval(() => setSecs((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [open, done]);

  const talk = useMemo(() => `crave.talk.${(startId + Number(today.slice(-2))) % 4}` as Key, [startId, today]);
  const weekStart = weekStartOf(today);
  const beaten = (cravings ?? []).filter((c) => c.data.outcome === "won" && c.day != null && daysBetween(weekStart, c.day) >= 0).length;

  const begin = () => {
    setSecs(WAIT);
    setDrank(false);
    setDone(null);
    setStartId((n) => n + 1);
    setOpen(true);
    vibrate("tap");
  };
  const finish = async (outcome: "won" | "ate") => {
    setDone(outcome);
    vibrate(outcome === "won" ? "done" : "tick");
    if (outcome === "won") falconReact("all");
    await putEntry({ kind: "craving", day: today, data: { outcome } });
  };

  return (
    <Card>
      <CardTitle icon="🍫" tone="food" sub={t("crave.sub")}>
        {t("crave.title")}
      </CardTitle>
      <Button className="w-full" onClick={begin}>
        {t("crave.btn")}
      </Button>
      {beaten > 0 && <p className="mt-2 text-center text-sm font-semibold text-accent">{t("crave.count", { n: beaten })}</p>}

      <Sheet open={open} onClose={() => setOpen(false)} title={t("crave.title")}>
        {done ? (
          <div className="space-y-4 text-center">
            <p className="text-[17px] font-semibold">{t(done === "won" ? "crave.wonMsg" : "crave.ateMsg")}</p>
            <Button className="w-full" onClick={() => setOpen(false)}>
              {t("crave.skip")}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="figure text-center text-6xl font-extrabold tabular">{t("crave.left", { m: Math.floor(secs / 60), s: String(secs % 60).padStart(2, "0") })}</p>
            <div className="h-2 overflow-hidden rounded-full bg-sunken">
              <div className="h-full rounded-full bg-food transition-[width] duration-1000 ease-linear" style={{ width: `${((WAIT - secs) / WAIT) * 100}%` }} />
            </div>
            <p className="text-center text-[16px] leading-relaxed text-ink-2">{t("crave.wait")}</p>
            <p className="rounded-2xl bg-food-soft p-3 text-center text-[15px] font-semibold text-food">{t(talk)}</p>
            <button
              disabled={drank}
              onClick={() => {
                setDrank(true);
                falconReact("water");
                void addWater(today, 1);
              }}
              className="press min-h-12 w-full rounded-2xl bg-water-soft font-semibold text-water disabled:opacity-60"
            >
              💧 {t("crave.water")}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => void finish("won")}>{t("crave.won")}</Button>
              <Button variant="soft" onClick={() => void finish("ate")}>
                {t("crave.ate")}
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </Card>
  );
}


