"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, type KeyboardEvent } from "react";
import { applyQuickActions } from "@/lib/applyQuickActions";
import { jobName } from "@/lib/duo/jobs";
import { openGame, show } from "@/lib/duo/overlay";
import type { GameKind } from "@/lib/duo/types";
import { useEntries, useHabits, useMachines, useSettings } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { parseQuickLog, type ParsedAction } from "@/lib/quickParse";
import { filterSpotlightHits, SPOTLIGHT_CATEGORIES, stepSpotlightIndex, type SpotlightCategory } from "@/lib/spotlight";
import { STAT_IDS } from "@/lib/stats";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { setSegment } from "../Segments";
import { vibrate } from "../ui";
import { Over } from "./parts";
import { useJobs } from "./useJobs";
import type { Us } from "./useUs";

type Hit = { id: string; cat: Exclude<SpotlightCategory, "all">; icon: string; title: string; sub: string; run: () => void };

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
  const [cat, setCat] = useState<SpotlightCategory>("all");
  const [cursor, setCursor] = useState(-1);
  const habits = useHabits();
  const settings = useSettings();
  const machines = useMachines();
  const journal = useEntries("journal");
  const tasks = useEntries("task");
  const jobs = useJobs();
  const ar = lang === "ar";

  const quickActions = useMemo(() => parseQuickLog(q), [q]);

  const runQuick = async (actions: ParsedAction[]) => {
    const n = await applyQuickActions(actions, { day: today, hour: null, role: us.myRole, emit: true });
    vibrate("done");
    toast("✨", ar ? `تم تسجيل ${n}` : `Logged ${n}`);
    close();
  };

  const all = useMemo<Hit[]>(() => {
    const out: Hit[] = [];
    for (const h of habits?.habits ?? []) {
      if (h.archived) continue;
      out.push({ id: `h:${h.id}`, cat: "habits", icon: h.emoji, title: displayName(h.name, lang), sub: ar ? "عادة" : "Habit", run: () => { close(); show({ k: "habits", id: h.id }); } });
    }
    if (settings?.supplementsEnabled !== false) {
      for (const s of habits?.supplements ?? []) {
        if (s.archived) continue;
        out.push({ id: `sup:${s.id}`, cat: "habits", icon: s.emoji, title: displayName(s.name, lang), sub: ar ? "مكمل" : "Supplement", run: () => { close(); show({ k: "shelf" }); } });
      }
    }
    for (const m of machines ?? []) {
      if (m.archived) continue;
      out.push({ id: `m:${m.id}`, cat: "habits", icon: m.emoji, title: displayName(m.name, lang), sub: ar ? "جهاز تمرين" : "Machine", run: () => { close(); openLog("workout"); } });
    }
    for (const e of tasks ?? []) {
      if (e.deleted || e.data.done) continue;
      const title = String(e.data.title ?? "");
      if (title) out.push({ id: `t:${e.id}`, cat: "tasks", icon: "☑️", title, sub: ar ? "مهمة" : "Task", run: () => { close(); router.push("/me"); } });
    }
    for (const j of jobs?.all ?? []) {
      out.push({ id: `j:${j.id}`, cat: "tasks", icon: "💍", title: jobName(j, lang), sub: ar ? "تحضير الزفاف" : "Wedding job", run: () => { close(); show({ k: "jobs" }); } });
    }
    for (const k of GAME_KINDS) {
      out.push({ id: `g:${k}`, cat: "games", icon: "🎲", title: w(`game.${k}`), sub: ar ? "لعبة" : "Game", run: () => { close(); openGame(k); router.push("/play"); } });
    }
    for (const e of (journal ?? []).slice(0, 40)) {
      if (e.deleted) continue;
      const body = String(e.data.text ?? e.data.body ?? "");
      if (body) out.push({ id: `jn:${e.id}`, cat: "journal", icon: "📓", title: body.slice(0, 60), sub: e.day ?? (ar ? "مذكرات" : "Journal"), run: () => { close(); setSegment("journey", "reports"); router.push("/journey"); } });
    }
    for (const sid of STAT_IDS) {
      out.push({ id: `s:${sid}`, cat: "stats", icon: "📊", title: w(`st.${sid}`), sub: ar ? "إحصائية" : "Stat", run: () => { close(); show({ k: "stat", id: sid }); } });
    }
    const doors: [string, string, string, () => void][] = [
      ["room", "🏠", ar ? "بيتنا" : "Our Home", () => { close(); show({ k: "room" }); }],
      ["jar", "🫙", ar ? "جرة الحب" : "Love Jar", () => { close(); show({ k: "jar" }); }],
      ["spinner", "🎡", ar ? "العجلة" : "Spinner", () => { close(); show({ k: "spinner" }); }],
      ["dates", "📅", ar ? "مناسباتنا" : "Our Dates", () => { close(); show({ k: "dates" }); }],
      ["couch", "🎬", ar ? "مشاهدة سوا" : "Couch Mode", () => { close(); show({ k: "couch" }); }],
      ["calm", "🌙", ar ? "هدوء ومزج النوم" : "Calm & Sleep Mixer", () => { close(); show({ k: "calm" }); }],
      ["table", "🍽️", ar ? "سجل الأكل" : "Food Table", () => { close(); show({ k: "table" }); }],
      ["shelf", "💊", ar ? "رف المكملات" : "Supplement Shelf", () => { close(); show({ k: "shelf" }); }],
      ["evening", "🌆", ar ? "إغلاق اليوم" : "Close the Day", () => { close(); show({ k: "evening" }); }],
      ["letters", "✉️", ar ? "رسائل لوقت ثاني" : "Time Letters", () => { close(); show({ k: "letters" }); }],
      ["vote", "🗳️", ar ? "تصويتنا" : "Our Votes", () => { close(); show({ k: "vote" }); }],
      ["numbers", "💑", ar ? "أرقامنا" : "Our Numbers", () => { close(); show({ k: "numbers" }); }],
      ["set", "⚙️", t("set.title"), () => { close(); router.push("/settings"); }],
      ["gym", "🏋️", t("pTab.gym"), () => { close(); setSegment("plan", "gym"); router.push("/plan"); }],
      ["play", "🎲", w("tab.play"), () => { close(); router.push("/play"); }],
    ];
    for (const [id, icon, title, run] of doors) out.push({ id: `d:${id}`, cat: "places", icon, title, sub: ar ? "انتقال" : "Go to", run });
    return out;
  }, [habits, settings?.supplementsEnabled, machines, journal, tasks, jobs, lang, ar, w, t, close, router]);

  const hits = useMemo(() => filterSpotlightHits(all, q, cat), [all, q, cat]);
  const activeHit = cursor >= 0 && cursor < hits.length ? cursor : quickActions.length > 0 ? -1 : hits.length > 0 ? 0 : -1;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => stepSpotlightIndex(c < 0 && quickActions.length === 0 ? 0 : c, hits.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => stepSpotlightIndex(c, hits.length, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeHit === -1 && quickActions.length > 0) void runQuick(quickActions);
      else if (activeHit >= 0 && hits[activeHit]) hits[activeHit].run();
    } else if (e.key === "Escape" && q.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setQ("");
      setCursor(-1);
    }
  };

  return (
    <Over title={ar ? "بحث سريع" : "Search"} onClose={close}>
      <div className="u-pad">
        <input
          className="u-field"
          type="search"
          autoFocus
          value={q}
          dir="auto"
          placeholder={ar ? "ابحث أو سجّل: 2 ماي، هدوء 5، غداء برياني..." : "Search or log: 2 water, calm 5, ate kebab..."}
          onChange={(e) => { setQ(e.target.value); setCursor(-1); }}
          onKeyDown={onKeyDown}
        />
        <div className="st-spot-cats no-scrollbar" role="group" aria-label={ar ? "التصنيف" : "Category"}>
          {SPOTLIGHT_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className="st-chip-btn"
              data-paper
              data-primary={cat === c.id || undefined}
              aria-pressed={cat === c.id}
              onClick={() => { vibrate("tick"); setCat(c.id); setCursor(-1); }}
            >
              <span aria-hidden>{c.icon}</span>
              <span>{c.label[lang]}</span>
            </button>
          ))}
        </div>
        {quickActions.length > 0 && (
          <button type="button" className="st-paper st-spot-quick" data-paper data-active={activeHit === -1 || undefined} onClick={() => void runQuick(quickActions)}>
            <span aria-hidden>✨</span>
            <span className="u-grow">
              <b>{ar ? "سجّل الآن" : "Log now"}</b>
              <small>{quickActions.map((a) => a.label[lang]).join(" · ")}</small>
            </span>
            {activeHit === -1 && <kbd className="st-spot-kbd" aria-hidden>↵</kbd>}
          </button>
        )}
        <div className="up-spot-list">
          {hits.map((h, i) => (
            <button key={h.id} type="button" className="up-spot-item st-paper" data-paper data-active={i === activeHit || undefined} onClick={h.run}>
              <i aria-hidden>{h.icon}</i>
              <span className="u-grow"><b dir="auto">{h.title}</b><small>{h.sub}</small></span>
              {i === activeHit && <kbd className="st-spot-kbd" aria-hidden>↵</kbd>}
            </button>
          ))}
          {!hits.length && !quickActions.length && <p className="u-quiet" style={{ textAlign: "center", padding: "1.5rem 0" }}>{w("chat.none")}</p>}
        </div>
      </div>
    </Over>
  );
}
