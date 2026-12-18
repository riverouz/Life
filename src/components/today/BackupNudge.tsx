"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { backupDue, lastBackupAt, saveBackupFile } from "@/lib/backup";
import { addDays, todayIn, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { useSyncState } from "@/lib/syncStatus";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

const LATER_KEY = "life-backup-later";

function readLater(): Day | null {
  try {
    return localStorage.getItem(LATER_KEY);
  } catch {
    return null;
  }
}

/** Your entries live on this phone. Once a month, a quiet nudge to keep a copy. */
export function BackupNudge({ today, startDay }: { today: Day; startDay: Day }) {
  const { t } = useI18n();
  const last = useLiveQuery(lastBackupAt, []);
  const sync = useSyncState();
  const [later, setLater] = useState<Day | null>(readLater);
  const [busy, setBusy] = useState(false);
  if (last === undefined) return null;
  const lastDay = last ? todayIn(undefined, new Date(last)) : null;
  if (!backupDue({ lastDay, startDay, today, snoozedUntil: later, synced: !!sync.email && !sync.missing.includes("entries") })) return null;

  return (
    <Card>
      <CardTitle icon="💾" tone="water">
        {t("bk.title")}
      </CardTitle>
      <p className="text-[0.9375rem] leading-relaxed text-ink-2">{lastDay ? t("bk.bodyLast") : t("bk.bodyNone")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          className="min-w-[10rem] flex-1"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await saveBackupFile(today, t("data.share"));
              vibrate("done");
              toast("💾", t("data.ready"));
            } catch (e) {
              console.error(e);
              toast("⚠️", t("data.fail"));
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("bk.save")}
        </Button>
        <Button
          variant="soft"
          className="flex-1"
          onClick={() => {
            const until = addDays(today, 7);
            try {
              localStorage.setItem(LATER_KEY, until);
            } catch {
              /* private mode: it just asks again next visit */
            }
            setLater(until);
          }}
        >
          {t("bk.later")}
        </Button>
      </div>
    </Card>
  );
}
