"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { show } from "@/lib/duo/overlay";
import { useEntries, useHabits, useMachines } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { STAT_IDS } from "@/lib/stats";
import { useI18n } from "@/lib/useI18n";
import { setSegment } from "../Segments";
import { Over } from "./parts";
import { useJobs } from "./useJobs";
import type { Us } from "./useUs";

type Hit = { id: string; icon: string; title: string; sub: string; run: () => void };

/** Universal fast local search across habits, tasks, journal, machines, wedding jobs, stats, and rooms. */
export function Spotlight({ us, close }: { us: Us; close: () => void }) {
  const { w, lang } = us;
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState("");
  const habits = useHabits();
  const machines = useMachines();
  const journal = useEntries("journal");
  const tasks = useEntries("task");
  const jobs = useJobs();
  const ar = lang === "ar";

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
      out.push({ id: `j:${j.id}`, icon: "💍", title: ar ? (j.title ?? j.id) : (j.title ?? j.id), sub: ar ? "تحضير الزفاف" : "Wedding job", run: () => { close(); show({ k: "jobs" }); } });
    }
    for (const e of (journal ?? []).slice(0, 40)) {
      if (e.deleted) continue;
      const body = String(e.data.text ?? e.data.body ?? "");
      if (body) out.push({ id: `jn:${e.id}`, icon: "📓", title: body.slice(0, 60), sub: e.day ?? (ar ? "مذكرات" : "Journal"), run: () => { close(); setSegment("journey", "reports"); router.push("/journey"); } });
    }
    for (const sid of STAT_IDS) {
      out.push({ id: `s:${sid}`, icon: "📊", title: w(`st.${sid}`), sub: ar ? "إحصائية" : "Stat", run: () => { close(); show({ k: "stat", id: sid }); } });
    }
    // Feature doors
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

  const query = q.trim().toLocaleLowerCase();
  const hits = query ? all.filter((x) => `${x.title} ${x.sub}`.toLocaleLowerCase().includes(query)).slice(0, 24) : all.slice(0, 14);

  return (
    <Over title={ar ? "بحث سريع" : "Search"} onClose={close}>
      <div className="u-pad">
        <input className="u-field" type="search" autoFocus value={q} dir="auto" placeholder={ar ? "ابحث عن عادة، جهاز، مهمة..." : "Search habits, gym, notes, rooms..."} onChange={(e) => setQ(e.target.value)} />
        <div className="up-spot-list">
          {hits.map((h) => (
            <button key={h.id} className="up-spot-item" onClick={h.run}>
              <i aria-hidden>{h.icon}</i>
              <span className="u-grow"><b dir="auto">{h.title}</b><small>{h.sub}</small></span>
            </button>
          ))}
          {!hits.length && <p className="u-quiet" style={{ textAlign: "center", padding: "1.5rem 0" }}>{w("chat.none")}</p>}
        </div>
      </div>
    </Over>
  );
}
