"use client";
import { useState } from "react";
import { daysBetween } from "@/lib/dates";
import { vibrate } from "../../ui";
import { Over } from "../parts";
import type { Us } from "../useUs";

type DateItem = { id: string; title: string; day: string };
const KEY = "life.our.dates";

/** Shared life milestones & trips countdown calendar (zero guest list, zero budget). */
export function OurDates({ us, close }: { us: Us; close: () => void }) {
  const ar = us.lang === "ar";
  const [items, setItems] = useState<DateItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
  });
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(us.today);
  const save = (next: DateItem[]) => {
    const sorted = [...next].sort((a, b) => a.day.localeCompare(b.day));
    setItems(sorted);
    try { localStorage.setItem(KEY, JSON.stringify(sorted)); } catch {}
  };

  return (
    <Over title={ar ? "مناسباتنا" : "Our Dates"} tone="u-mist" onClose={close}>
      <div className="u-pad u-stack" style={{ gap: 14 }}>
        <form className="v-box u-stack" style={{ gap: 8 }} onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !day) return;
          vibrate("done");
          save([...items, { id: crypto.randomUUID(), title: title.trim(), day }]);
          setTitle("");
        }}>
          <input className="u-field" maxLength={50} dir="auto" value={title} placeholder={ar ? "ذكرى، سفرة، مناسبة..." : "Anniversary, trip, milestone..."} onChange={(e) => setTitle(e.target.value)} />
          <input className="u-field" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          <button className="u-btn" disabled={!title.trim()}>{ar ? "إضافة" : "Add date"}</button>
        </form>
        {items.length === 0 ? <p className="u-quiet" style={{ textAlign: "center" }}>{ar ? "ضيفوا أول مناسبة حلوة" : "Add your first milestone"}</p> : items.map((it) => {
          const left = daysBetween(us.today, it.day);
          return (
            <div key={it.id} className="u-row">
              <div className="u-grow">
                <b dir="auto">{it.title}</b>
                <small className="u-quiet u-num" style={{ display: "block" }}>{it.day} · {left === 0 ? (ar ? "اليوم!" : "Today!") : left > 0 ? (ar ? `بعد ${left} يوم` : `In ${left}d`) : (ar ? `قبل ${Math.abs(left)} يوم` : `${Math.abs(left)}d ago`)}</small>
              </div>
              <button type="button" className="u-round" aria-label={us.w("delete")} onClick={() => { vibrate("off"); save(items.filter((x) => x.id !== it.id)); }}>×</button>
            </div>
          );
        })}
      </div>
    </Over>
  );
}
