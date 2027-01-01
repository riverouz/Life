"use client";
import { useState } from "react";
import { addDays, daysBetween } from "@/lib/dates";
import { post } from "@/lib/duo/store";
import { newThing, putThing } from "@/lib/duo/things";
import { datesFromThings, type OurDateItem } from "@/lib/duo/worldSync";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { vibrate } from "../../ui";
import { Over, Roll } from "../parts";
import type { Us } from "../useUs";

const KEY = "life.our.dates";
const ICONS = ["💍", "✈️", "🎂", "❤️", "🏡"] as const;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Validates locally cached OurDates JSON so malformed storage never crashes the countdown sheet. */
export function parseLocalDates(raw: string | null): OurDateItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: OurDateItem[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || !rec.id.trim()) continue;
      if (typeof rec.title !== "string" || !rec.title.trim()) continue;
      if (typeof rec.day !== "string" || !ISO_DAY.test(rec.day)) continue;
      out.push({
        id: rec.id,
        title: rec.title,
        day: rec.day,
        icon: typeof rec.icon === "string" && rec.icon.trim() ? rec.icon : "❤️",
      });
    }
    return out.sort((a, b) => a.day.localeCompare(b.day));
  } catch {
    return [];
  }
}

/** Shared life milestones & trips countdown calendar synced via duo_things with localStorage fallback. */
export function OurDates({ us, close }: { us: Us; close: () => void }) {
  const { s, lang, today } = us;
  const ar = lang === "ar";
  const paired = s.phase === "paired";

  const [localItems, setLocalItems] = useState<OurDateItem[]>(() => {
    try { return parseLocalDates(localStorage.getItem(KEY)); } catch { return []; }
  });
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(today);
  const [icon, setIcon] = useState<string>(ICONS[0]);
  const [sending, setSending] = useState(false);

  const saveLocal = (next: OurDateItem[]) => {
    const sorted = [...next].sort((a, b) => a.day.localeCompare(b.day));
    setLocalItems(sorted);
    try { localStorage.setItem(KEY, JSON.stringify(sorted)); } catch {}
  };

  const items = paired ? datesFromThings(s.things, localItems) : localItems;
  const upcoming = items.filter((it) => daysBetween(today, it.day) >= 0);
  const past = items.filter((it) => daysBetween(today, it.day) < 0).reverse();
  const nextUp = upcoming[0] ?? null;

  const addDate = (t: string, d: string, ic: string) => {
    const id = crypto.randomUUID();
    saveLocal([...localItems, { id, title: t, day: d, icon: ic }]);
    if (paired) void newThing("dates", t, { day: d, kind: ic }, id);
  };

  const removeDate = (id: string) => {
    vibrate("off");
    const prevLocal = localItems;
    const synced = s.things.find((t) => t.id === id && t.list === "dates");
    saveLocal(localItems.filter((x) => x.id !== id));
    if (paired && synced) void putThing(synced, { gone: true });
    offerUndo(ar ? "انمسحت المناسبة" : "Date removed", async () => {
      saveLocal(prevLocal);
      if (paired && synced) await putThing(synced, { gone: false });
    });
  };

  const sendNextToChat = async () => {
    if (!nextUp || sending) return;
    setSending(true);
    try {
      const left = daysBetween(today, nextUp.day);
      const when = left === 0 ? (ar ? "اليوم!" : "today!") : ar ? `بعد ${left} يوم` : `in ${left}d`;
      await post({ kind: "text", body: `${nextUp.icon || "❤️"} ${nextUp.title} — ${when} (${nextUp.day})` });
      vibrate("confirm");
      toast("💌", ar ? "انرسلت للشات" : "Sent to chat");
    } catch {
      toast("⚠️", ar ? "تعذر الإرسال" : "Could not send");
    } finally {
      setSending(false);
    }
  };

  const renderRow = (it: OurDateItem) => {
    const left = daysBetween(today, it.day);
    return (
      <div key={it.id} className="u-row st-paper" data-paper style={{ padding: "0.7rem 0.9rem" }}>
        <span aria-hidden style={{ fontSize: "1.4rem" }}>{it.icon || "❤️"}</span>
        <div className="u-grow">
          <b dir="auto">{it.title}</b>
          <small className="u-quiet u-num" style={{ display: "block" }}>
            {it.day} · {left === 0 ? (ar ? "اليوم!" : "Today!") : left > 0 ? (ar ? `بعد ${left} يوم` : `In ${left}d`) : (ar ? `قبل ${Math.abs(left)} يوم` : `${Math.abs(left)}d ago`)}
          </small>
        </div>
        <button type="button" data-paper className="u-round" aria-label={us.w("delete")} onClick={() => removeDate(it.id)}>×</button>
      </div>
    );
  };

  return (
    <Over title={ar ? "مناسباتنا" : "Our Dates"} tone="u-mist" onClose={close}>
      <div className="u-pad u-stack" style={{ gap: 14 }}>
        {nextUp && (
          <div className="st-paper st-date-hero" data-paper>
            <span aria-hidden style={{ fontSize: "2.2rem" }}>{nextUp.icon || "❤️"}</span>
            <div className="u-grow">
              <small className="st-micro">{ar ? "أقرب مناسبة" : "Next milestone"}</small>
              <b dir="auto" style={{ display: "block", fontSize: "1.12rem", fontWeight: 800 }}>{nextUp.title}</b>
              <small className="u-quiet u-num">{nextUp.day}</small>
              {paired && (
                <div style={{ marginTop: 6 }}>
                  <button
                    type="button"
                    data-paper
                    className="st-chip-btn"
                    disabled={sending}
                    onClick={() => void sendNextToChat()}
                  >
                    {sending ? (ar ? "جاري الإرسال..." : "Sending...") : (ar ? "للشات" : "Send to chat")}
                  </button>
                </div>
              )}
            </div>
            <div style={{ textAlign: "center" }}>
              <Roll value={String(daysBetween(today, nextUp.day))} className="st-figure" />
              <small className="st-micro" style={{ display: "block" }}>{daysBetween(today, nextUp.day) === 0 ? (ar ? "اليوم" : "today") : (ar ? "يوم" : "days")}</small>
            </div>
          </div>
        )}

        <form className="st-paper u-stack" data-paper style={{ gap: 8, padding: "1rem" }} onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !day) return;
          vibrate("done");
          addDate(title.trim(), day, icon);
          setTitle("");
        }}>
          <div className="up-qchips" style={{ justifyContent: "center" }}>
            {ICONS.map((ic) => (
              <button key={ic} type="button" data-paper aria-pressed={icon === ic} style={icon === ic ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { vibrate("tick"); setIcon(ic); }}>{ic}</button>
            ))}
          </div>
          <input
            className="u-field"
            maxLength={50}
            dir="auto"
            value={title}
            placeholder={ar ? "ذكرى، سفرة، مناسبة..." : "Anniversary, trip, milestone..."}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && title.length > 0) {
                e.preventDefault();
                e.stopPropagation();
                setTitle("");
              }
            }}
          />
          <div className="up-qchips" style={{ justifyContent: "center" }}>
            {([7, 30, 100] as const).map((offset) => (
              <button key={offset} type="button" data-paper className="u-num" onClick={() => { vibrate("tick"); setDay(addDays(today, offset)); }}>+{offset}d</button>
            ))}
          </div>
          <input className="u-field" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          <button type="submit" data-paper className="u-btn" disabled={!title.trim()}>{ar ? "إضافة" : "Add date"}</button>
        </form>

        {items.length === 0 ? (
          <p className="u-quiet" style={{ textAlign: "center" }}>{ar ? "ضيفوا أول مناسبة حلوة" : "Add your first milestone"}</p>
        ) : (
          <>
            {upcoming.length > 0 && (
              <section className="u-stack" style={{ gap: 8 }}>
                <h2 className="st-micro">{ar ? "القادمة" : "Upcoming"}</h2>
                {upcoming.map(renderRow)}
              </section>
            )}
            {past.length > 0 && (
              <section className="u-stack" style={{ gap: 8 }}>
                <h2 className="st-micro">{ar ? "ذكريات مرّت" : "Past"}</h2>
                {past.map(renderRow)}
              </section>
            )}
          </>
        )}
      </div>
    </Over>
  );
}
