"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { addWater, logWaist, logWeight, setMood, setSleep } from "@/lib/actions";
import { fold } from "@/lib/duo/chat";
import { jobName } from "@/lib/duo/jobs";
import { openGame, show } from "@/lib/duo/overlay";
import type { GameKind } from "@/lib/duo/types";
import { putEntry } from "@/lib/entries";
import { useEntries, useHabits, useMachines } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { parseQuickLog, type ParsedAction } from "@/lib/quickParse";
import { NAP_KIND } from "@/lib/routines";
import { STAT_IDS } from "@/lib/stats";
import { putTask } from "@/lib/tasks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { setSegment } from "../Segments";
import { vibrate } from "../ui";
import { Over } from "./parts";
import { useJobs } from "./useJobs";
import type { Us } from "./useUs";

type Hit = { id: string; icon: string; title: string; sub: string; run: () => void };

const GAME_KINDS: readonly GameKind[] = [
  "draw", "four", "tug", "meld", "dots", "pairs", "know", "lines",
  "wave", "corpse", "wordlock", "hearts", "snap", "flip",
];

/** Universal fast local search across habits, games, tasks, journal, machines, wedding jobs, stats, rooms & live Quick-Log. */
export function Spotlight({ us, close }: { us: Us; close: () => void }) {
  const { w, lang, today } = us;
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState("");
  const habits = useHabits();
  const machines = useMachines();
  const journal = useEntries("journal");
  const tasks = useEntries("task");
  const jobs = useJobs();
  const ar = lang === "ar";

  const quickActions = useMemo(() => parseQuickLog(q), [q]);

  const runQuick = async (actions: ParsedAction[]) => {
    for (const a of actions) {
      if (a.kind === "water") await addWater(today, a.glasses);
      if (a.kind === "tea") for (let i = 0; i < a.count; i++) await putEntry({ kind: "drink", day: today, data: { type: "tea" } });
      if (a.kind === "coffee") for (let i = 0; i < a.count; i++) await putEntry({ kind: "drink", day: today, data: { type: "coffee" } });
      if (a.kind === "nap") await putEntry({ id: `nap-${today}`, kind: NAP_KIND, day: today, data: { minutes: a.minutes } });
      if (a.kind === "task") await putTask({ title: a.title, day: today, emoji: "☑️", time: null });
      if (a.kind === "weight") await logWeight(today, a.kg);
      if (a.kind === "sleep") await setSleep(today, a.hours);
      if (a.kind === "waist") await logWaist(today, a.cm);
      if (a.kind === "mood") await setMood(today, a.level);
      if (a.kind === "energy") await putEntry({ id: `energy-${today}`, kind: "energy", day: today, data: { level: a.level } });
    }
    vibrate("done");
    toast("✨", ar ? `تم تسجيل ${actions.length}` : `Logged ${actions.length}`);
    close();
  };

  const all = useMemo<Hit[]>(() => {
    const out: Hit[] = [];
    for (const h of habits?.habits ?? []) {
      if (h.archived) continue;
      out.push({ id: `h:${h.id}`, icon: h.emoji, title: displayName(h.name, lang), sub: ar ? "عادة" : "Habit", run: () => { close(); show({ k: "habits", id: h.id }); } });
    }
    for (const m of machines ?? []) {
      if (m.archived) continue;
      out.push({ id: `m:${m.id}`, icon: m.emoji, title: displayName(m.name, lang), sub: ar ? "جهاز تمرين" : "Machine", run: () => { close(); openLog("workout"); } });
    }
    for (const e of tasks ?? []) {
      if (e.deleted || e.data.done) continue;
      const title = String(e.data.title ?? "");
      if (title) out.push({ id: `t:${e.id}`, icon: "☑️", title, sub: ar ? "مهمة" : "Task", run: () => { close(); router.push("/me"); } });
    }
    for (const j of jobs?.all ?? []) {
      out.push({ id: `j:${j.id}`, icon: "💍", title: jobName(j, lang), sub: ar ? "تحضير الزفاف" : "Wedding job", run: () => { close(); show({ k: "jobs" }); } });
    }
    for (const k of GAME_KINDS) {
      out.push({ id: `g:${k}`, icon: "🎲", title: w(`game.${k}`), sub: ar ? "لعبة" : "Game", run: () => { close(); openGame(k); router.push("/play"); } });
    }
    for (const e of (journal ?? []).slice(0, 40)) {
      if (e.deleted) continue;
      const body = String(e.data.text ?? e.data.body ?? "");
      if (body) out.push({ id: `jn:${e.id}`, icon: "📓", title: body.slice(0, 60), sub: e.day ?? (ar ? "مذكرات" : "Journal"), run: () => { close(); setSegment("journey", "reports"); router.push("/journey"); } });
    }
    for (const sid of STAT_IDS) {
      out.push({ id: `s:${sid}`, icon: "📊", title: w(`st.${sid}`), sub: ar ? "إحصائية" : "Stat", run: () => { close(); show({ k: "stat", id: sid }); } });
    }
    const doors: [string, string, string, () => void][] = [
      ["room", "🏠", ar ? "بيتنا" : "Our Home", () => { close(); show({ k: "room" }); }],
      ["jar", "🫙", ar ? "جرة الحب" : "Love Jar", () => { close(); show({ k: "jar" }); }],
      ["spinner", "🎡", ar ? "العجلة" : "Spinner", () => { close(); show({ k: "spinner" }); }],
      ["dates", "📅", ar ? "مناسباتنا" : "Our Dates", () => { close(); show({ k: "dates" }); }],
      ["couch", "🎬", ar ? "مشاهدة سوا" : "Couch Mode", () => { close(); show({ k: "couch" }); }],
      ["set", "⚙️", t("set.title"), () => { close(); router.push("/settings"); }],
      ["gym", "🏋️", t("pTab.gym"), () => { close(); setSegment("plan", "gym"); router.push("/plan"); }],
      ["play", "🎲", w("tab.play"), () => { close(); router.push("/play"); }],
    ];
    for (const [id, icon, title, run] of doors) out.push({ id: `d:${id}`, icon, title, sub: ar ? "انتقال" : "Go to", run });
    return out;
  }, [habits, machines, journal, tasks, jobs, lang, ar, w, t, close, router]);

  const fq = fold(q.trim()).text;
  const hits = fq ? all.filter((x) => fold(`${x.title} ${x.sub}`).text.includes(fq)).slice(0, 24) : all.slice(0, 14);

  return (
    <Over title={ar ? "بحث سريع" : "Search"} onClose={close}>
      <div className="u-pad">
        <input
          className="u-field"
          type="search"
          autoFocus
          value={q}
          dir="auto"
          placeholder={ar ? "ابحث أو سجّل: 2 ماي، شاي، نوم 7..." : "Search or log: 2 water, tea, slept 7h..."}
          onChange={(e) => setQ(e.target.value)}
        />
        {quickActions.length > 0 && (
          <button type="button" className="st-paper st-spot-quick" data-paper onClick={() => void runQuick(quickActions)}>
            <span aria-hidden>✨</span>
            <span className="u-grow">
              <b>{ar ? "سجّل الآن" : "Log now"}</b>
              <small>{quickActions.map((a) => a.label[lang]).join(" · ")}</small>
            </span>
          </button>
        )}
        <div className="up-spot-list">
          {hits.map((h) => (
            <button key={h.id} type="button" className="up-spot-item st-paper" data-paper onClick={h.run}>
              <i aria-hidden>{h.icon}</i>
              <span className="u-grow"><b dir="auto">{h.title}</b><small>{h.sub}</small></span>
            </button>
          ))}
          {!hits.length && !quickActions.length && <p className="u-quiet" style={{ textAlign: "center", padding: "1.5rem 0" }}>{w("chat.none")}</p>}
        </div>
      </div>
    </Over>
  );
}
