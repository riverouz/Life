"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { addWater } from "@/lib/actions";
import { daysBetween, type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { useEntries } from "@/lib/hooks";
import { weekStartOf } from "@/lib/insights";
import { falconReact } from "@/lib/mascot";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Bean } from "../us/Bean";
import { useUs } from "../us/useUs";
import { Icon } from "../Icon";
import { Button, Card, CardTitle, Sheet } from "../ui";

const WAIT = 10 * 60;

/** "I want something" gets a 10-minute wait, a glass of water and a pep talk before it gets a snack. */
export function Craving({ today }: { today: Day }) {
  const { t } = useI18n();
  const { myRole } = useUs();
  const cravings = useEntries("craving");
  const [open, setOpen] = useState(false);
  const [secs, setSecs] = useState(WAIT);
  const [drank, setDrank] = useState(false);
  const [done, setDone] = useState<"won" | "ate" | null>(null);
  const [startId, setStartId] = useState(0);
  const endAtRef = useRef(0);

  useEffect(() => {
    if (!open || done) return;
    if (!endAtRef.current) endAtRef.current = Date.now() + WAIT * 1000;
    const sync = () => setSecs(Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000)));
    sync();
    const id = window.setInterval(sync, 500);
    const onVis = () => { if (!document.hidden) sync(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [open, done, startId]);

  const talk = useMemo(() => `crave.talk.${(startId + Number(today.slice(-2))) % 4}` as Key, [startId, today]);
  const weekStart = weekStartOf(today);
  const beaten = (cravings ?? []).filter((c) => c.data.outcome === "won" && c.day != null && daysBetween(weekStart, c.day) >= 0).length;

  const begin = () => {
    endAtRef.current = Date.now() + WAIT * 1000;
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
    const id = `craving-${today}-${Date.now()}`;
    await putEntry({ id, kind: "craving", day: today, data: { outcome } });
    offerUndo(t(outcome === "won" ? "crave.won" : "crave.ate"), async () => {
      await removeEntry(id);
      setDone(null);
    });
  };

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="🍫" tone="food">
        {t("crave.title")}
      </CardTitle>
      <Button className="w-full" onClick={begin}>
        {t("crave.btn")}
      </Button>
      {beaten > 0 && <p className="mt-2 text-center text-sm font-semibold text-accent">{t("crave.count", { n: beaten })}</p>}

      <Sheet open={open} onClose={() => setOpen(false)} title={t("crave.title")}>
        {done ? (
          <div className="space-y-4 text-center">
            <div className="grid place-items-center"><Bean role={myRole} face={done === "won" ? "strong" : "wink"} size={132} bust /></div>
            <p className="text-[1.0625rem] font-semibold">{t(done === "won" ? "crave.wonMsg" : "crave.ateMsg")}</p>
            <Button className="w-full" onClick={() => setOpen(false)}>
              {t("crave.skip")}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="i-wait">
              <svg viewBox="0 0 120 120" aria-hidden><circle cx="60" cy="60" r="54" /><circle cx="60" cy="60" r="54" pathLength={1} strokeDasharray={1} strokeDashoffset={secs / WAIT} style={{ opacity: secs < WAIT ? 1 : 0 }} /></svg>
              <Bean role={myRole} face={drank ? "happy" : secs > WAIT / 2 ? "grit" : "strong"} size={96} bust />
            </div>
            <p className="i-clock" role="timer">{t("crave.left", { m: Math.floor(secs / 60), s: String(secs % 60).padStart(2, "0") })}</p>
            <p className="text-center text-[1rem] leading-relaxed text-ink-2">{t("crave.wait")}</p>
            <p className="i-talk st-paper" data-paper>{t(talk)}</p>
            <button
              type="button"
              data-paper
              disabled={drank}
              onClick={() => {
                setDrank(true);
                vibrate("done");
                falconReact("water");
                toast("💧", "+1");
                void addWater(today, 1);
                offerUndo(t("crave.water"), async () => {
                  setDrank(false);
                  await addWater(today, -1);
                });
              }}
              className="press flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-sunken font-bold"
            >
              <Icon name={drank ? "check" : "drop"} className="size-6 shrink-0" /> {t("crave.water")}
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


