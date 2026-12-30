"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";
import { Icon, iconFor } from "./Icon";
import { Safe } from "./Safe";
import { Sheet } from "./ui";

export type Tool = { id: string; emoji: string; title: string; render: () => ReactNode; /** Goes to a screen of its own instead of opening here. */ go?: () => void; /** The area colour, like "var(--c-food)". Falls back to a steady cycle. */ hue?: string; /** In a grid: a picture instead of the icon, a tone of its own, and a number that says how it stands. */ pic?: ReactNode; tone?: string; note?: ReactNode };

/** Each row gets its own soft colour, in a steady order, so a list reads at a glance. */
const HUES = ["var(--c-water)", "var(--c-sleep)", "var(--c-food)", "var(--c-mood)", "var(--c-body)", "var(--c-move)", "var(--c-mind)"];

/**
 * Many cards folded into one quiet list: a row per card, and the card itself opens
 * in a sheet on tap. Keeps a tab to one card's worth of space however much it holds.
 */
export function ToolList({ title, tools, grid, groups }: { title?: string; tools: Tool[]; /** Two across, each with a big picture. */ grid?: boolean; /** Under headings, each a card of its own. */ groups?: { title: string; tone: string; ids: readonly string[] }[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const current = tools.find((x) => x.id === open);
  if (!tools.length) return null;
  const go = (x: Tool) => { vibrate("tap"); if (x.go) x.go(); else setOpen(x.id); };
  const sheet = (
    <Sheet open={current != null} onClose={() => setOpen(null)} title={current?.title ?? ""} bare>
      <div className="tool-body" data-title={current?.title} data-empty={t("tool.empty")}>{current && <Safe name={current.id}>{current.render()}</Safe>}</div>
    </Sheet>
  );
  if (groups) return (
    <>
      {groups.map((g) => (
        <section key={g.title} className={`u lk-group st-paper ${g.tone}`}>
          <h2 className="u-h2">{g.title}</h2>
          <ul>{g.ids.flatMap((id) => { const x = tools.find((y) => y.id === id); return x ? [<li key={id}><button type="button" data-paper onClick={() => go(x)}><i aria-hidden>{x.emoji}</i><b>{x.title}</b></button></li>] : []; })}</ul>
        </section>
      ))}
      {sheet}
    </>
  );
  return (
    <section className={grid ? "tool-grid" : "card tool-list st-paper px-4 py-1"} aria-label={title}>
      {title && <h2 className="pt-3 pb-1 text-[0.8125rem] font-semibold text-ink-3">{title}</h2>}
      <ul>
        {tools.map((x, i) => {
          const icon = iconFor(x.emoji);
          return (
          <li key={x.id}>
            <button
              type="button"
              data-paper
              className={`tool-row press ${x.tone ?? ""}`}
              data-pic={x.pic ? "1" : undefined}
              onClick={() => go(x)}
            >
              {x.pic ? <span className="lk-pic" aria-hidden>{x.pic}</span> : <span className="tool-emoji" data-icon={icon ? "1" : undefined} style={{ "--hue": x.hue ?? HUES[i % HUES.length] } as CSSProperties} aria-hidden>
                {icon ? <Icon name={icon} className={grid ? "size-7" : "size-[18px]"} /> : x.emoji}
              </span>}
              <span className="tool-name min-w-0 flex-1 truncate text-start text-[0.9375rem] font-semibold text-ink">{x.title}{x.note != null && <small className="u-num">{x.note}</small>}</span>
              <Icon name="chevronRight" className="tool-chev size-4 text-ink-3" />
            </button>
          </li>
          );
        })}
      </ul>
      {sheet}
    </section>
  );
}
