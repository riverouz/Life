"use client";
import { useMemo } from "react";
import { CHECK_ID, CHECK_KIND, cleanCheckState } from "@/lib/checklist";
import { jobsShared } from "@/lib/duo/jobs";
import { meOf } from "@/lib/duo/store";
import { useDuo } from "@/lib/duo/useDuo";
import { useEntries, usePrefs, useSettings } from "@/lib/hooks";
import { isFor, ownJobs, sharedJobs, type Job } from "@/lib/jobs";

/** The wedding list, shared or this phone's own, in date order. `mine` leaves out what only the other one does. Null while loading. */
export function useJobs(): { all: Job[]; mine: Job[]; shared: boolean } | null {
  const s = useDuo();
  const prefs = usePrefs();
  const settings = useSettings();
  const saved = useEntries(CHECK_KIND);
  const shared = jobsShared(s);
  const wedding = (shared ? s.couple?.wedding_on : null) ?? settings?.weddingDate;
  const seat = meOf(s)?.seat;
  const { jobs, members } = s;
  return useMemo(() => {
    if (!wedding || (!shared && !saved)) return null;
    const all = shared ? sharedJobs(jobs, members, wedding) : ownJobs(cleanCheckState(saved?.find((e) => e.id === CHECK_ID)?.data), prefs.role, wedding);
    return { all, mine: shared ? all.filter((j) => isFor(j, seat)) : all, shared };
  }, [wedding, shared, saved, jobs, members, prefs.role, seat]);
}
