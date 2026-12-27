"use client";
import { useRef } from "react";
import { addHabit, updateHabit } from "@/lib/actions";
import { sortDump, TASK_KIND, tasksFor, tasksOf, type Task } from "@/lib/brainDump";
import { burst } from "@/lib/burst";
import { addDays, formatDay } from "@/lib/dates";
import { useDraft } from "@/lib/drafts";
import { removeEntry } from "@/lib/entries";
import { useEntries } from "@/lib/hooks";
import { putTask, tickTask } from "@/lib/tasks";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

/** Things to do once, and one line to write the next one in. A day or an hour in the line is understood; "every Monday" makes a habit. */
export function Tasks({ us }: { us: Us }) {
  const { w, today, myRole, lang } = us;
  const ar = lang === "ar";
  const rows = useEntries(TASK_KIND), [text, setText] = useDraft("head");
  const inputRef = useRef<HTMLInputElement>(null);
  if (!rows) return null;
  const all = tasksOf(rows), now = tasksFor(all, today), soon = all.filter((x) => x.day > today && !x.done).sort((a, b) => a.day.localeCompare(b.day)).slice(0, 5);
  const doneToday = now.filter((x) => x.done);
  const add = async () => {
    const found = sortDump(text, today);
    if (!found.length) return;
    vibrate("done");
    setText("");
    for (const s of found) {
      if (s.kind === "task") { await putTask(s); continue; }
      const h = await addHabit({ name: s.name, emoji: s.emoji, kind: "habit", remindAt: s.time, frequency: s.days === "0123456" ? "daily" : "days", days: s.days }, today);
      offerUndo(`${s.emoji} ${s.name}`, () => updateHabit(h.id, { archived: true }));
    }
  };
  const clearDone = async () => {
    if (!doneToday.length) return;
    vibrate("off");
    const removed = [...doneToday];
    await Promise.all(removed.map((t) => removeEntry(t.id)));
    offerUndo(ar ? `${removed.length} مهام` : `${removed.length} tasks`, async () => {
      for (const t of removed) await putTask(t);
    });
  };
  const prefill = (prefix: string) => {
    vibrate("tick");
    setText(prefix);
    inputRef.current?.focus();
  };
  const when = (x: Task) => [x.day > today ? (x.day === addDays(today, 1) ? w("eve.tomorrow") : formatDay(x.day, { weekday: "long", day: "numeric", month: "short" })) : null, x.time].filter(Boolean).join(" · ");
  const row = (x: Task) => (
    <li key={x.id} data-done={x.done || undefined}>
      <button role="checkbox" aria-checked={x.done} aria-label={x.title} onClick={(e) => { vibrate(x.done ? "off" : "done"); if (!x.done) burst(e.currentTarget.querySelector(".u-tick"), myRole, 7); void tickTask(x); }}>
        <span className="u-tick" data-role={myRole} data-on={x.done || undefined}>{x.done && <Icon name="check" className="size-5" />}</span>
        <span className="u-grow"><b dir="auto">{x.title}</b>{when(x) && <small><bdi>{when(x)}</bdi></small>}</span><i aria-hidden>{x.emoji}</i>
      </button>
      <button className="k-x" aria-label={`${w("delete")}: ${x.title}`} onClick={() => { vibrate("off"); void removeEntry(x.id); offerUndo(x.title, async () => void (await putTask(x))); }}><Icon name="close" className="size-5" /></button>
    </li>
  );
  return (
    <section className="v-sec k-tasks st-paper" data-paper>
      <header className="st-task-head">
        <div className="st-task-title">
          <h2 className="u-h">{w("todo.day")}</h2>
          {now.length > 0 && <span className="st-pill u-num" dir="ltr">{doneToday.length}/{now.length}</span>}
        </div>
        {doneToday.length > 0 && (
          <button type="button" className="st-chip-btn" data-paper onClick={() => void clearDone()}>
            {ar ? "مسح المنجز" : "Clear done"}
          </button>
        )}
      </header>
      {now.length + soon.length > 0 && <ul>{now.map(row)}{soon.map(row)}</ul>}
      <form className="k-one" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <input ref={inputRef} dir={text ? "auto" : undefined} maxLength={200} value={text} placeholder={w("todo.add")} aria-label={w("todo.day")} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
        <button className="u-round u-go" aria-label={w("me.add")} disabled={!text.trim()}><Icon name="plus" className="size-7" /></button>
      </form>
      {!text.trim() && (
        <div className="st-task-chips">
          <button type="button" className="st-chip-btn" data-paper onClick={() => prefill(ar ? "بكرة 9:00 " : "tomorrow 9am ")}>
            <span aria-hidden>📅</span>
            <span>{ar ? "بكرة 9:00" : "tomorrow 9am"}</span>
          </button>
          <button type="button" className="st-chip-btn" data-paper onClick={() => prefill(ar ? "كل اثنين " : "every Monday ")}>
            <span aria-hidden>🔁</span>
            <span>{ar ? "كل اثنين" : "every Monday"}</span>
          </button>
        </div>
      )}
    </section>
  );
}

