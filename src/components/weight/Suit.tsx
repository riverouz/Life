"use client";

import { useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, useWeights } from "@/lib/hooks";
import { SUIT_MARGIN_KG, suitStatus } from "@/lib/suit";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

const ID = "suit-fitting";

/** The suit fitting: a date, then a watch on the scale so the suit still fits on the day. */
export function SuitCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t } = useI18n();
  const rows = useEntries("suit");
  const weights = useWeights();
  const [picking, setPicking] = useState(false);
  if (!rows || !weights) return null;
  const fitting = rows.find((r) => r.id === ID)?.day ?? null;

  const save = (day: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    vibrate("tap");
    void putEntry({ id: ID, kind: "suit", day, data: {} });
    setPicking(false);
  };

  const s = fitting ? suitStatus(fitting, today, weights) : null;
  const sign = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;

  return (
    <Card>
      <CardTitle
        icon="🤵"
        tone="gold"
        sub={fitting ? t("suit.on", { date: formatDay(fitting, { weekday: "short", day: "numeric", month: "short" }) }) : t("suit.sub")}
      >
        {t("suit.title")}
      </CardTitle>

      {picking || !fitting ? (
        <div className="flex items-center gap-2">
          <input
            type="date"
            defaultValue={fitting ?? ""}
            max={wedding}
            onChange={(e) => e.target.value && save(e.target.value)}
            aria-label={t("suit.pick")}
            className="figure min-w-0 flex-1 rounded-2xl border border-line bg-sunken px-3 py-3 text-[1rem] outline-none focus:border-gold"
          />
          {fitting && (
            <Button variant="soft" className="shrink-0" onClick={() => setPicking(false)}>
              {t("letter.cancel")}
            </Button>
          )}
        </div>
      ) : s?.phase === "before" ? (
        <p className="text-[0.875rem] leading-snug text-ink-2">{t(s.inDays === 0 ? "suit.today" : "suit.before", { n: s.inDays })}</p>
      ) : s?.phase === "after" ? (
        s.delta === null ? (
          <p className="text-[0.875rem] leading-snug text-ink-2">{t("suit.noWeight")}</p>
        ) : (
          <div className="flex items-center gap-3">
            <div className={`suit-dial grid size-16 shrink-0 place-items-center rounded-full ${s.ok ? "suit-ok" : "suit-warn"}`}>
              <bdi className="figure text-[0.9375rem] font-bold">{sign(s.delta)}</bdi>
            </div>
            <p className="min-w-0 flex-1 text-[0.875rem] leading-snug text-ink-2">
              {s.ok ? t("suit.ok", { n: SUIT_MARGIN_KG }) : t(s.delta > 0 ? "suit.up" : "suit.down", { n: SUIT_MARGIN_KG })}
            </p>
          </div>
        )
      ) : null}

      {fitting && !picking && (
        <div className="mt-3 flex gap-4 text-[0.8125rem] font-semibold text-ink-3">
          <button onClick={() => setPicking(true)}>{t("suit.change")}</button>
          <button onClick={() => void removeEntry(ID)}>{t("suit.clear")}</button>
        </div>
      )}
    </Card>
  );
}
