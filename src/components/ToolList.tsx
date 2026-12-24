"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";
import { Icon, iconFor } from "./Icon";
import { Safe } from "./Safe";
import { Sheet } from "./ui";

export type Tool = { id: string; emoji: string; title: string; render: () => ReactNode; /** Goes to a screen of its own instead of opening here. */ go?: () => void; /** The area colour, like "var(--c-food)". Falls back to a steady cycle. */ hue?: string };

/** Each row gets its own soft colour, in a steady order, so a list reads at a glance. */
const HUES = ["var(--c-water)", "var(--c-sleep)", "var(--c-food)", "var(--c-mood)", "var(--c-body)", "var(--c-move)", "var(--c-mind)"];

/**
 * Many cards folded into one quiet list: a row per card, and the card itself opens
 * in a sheet on tap. Keeps a tab to one card's worth of space however much it holds.
 */
export function ToolList({ title, tools, grid }: { title?: string; tools: Tool[]; /** Two across, each with a big picture. */ grid?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const current = tools.find((x) => x.id === open);
  if (!tools.length) return null;
  return (
    <section className={grid ? "tool-grid" : "card tool-list px-4 py-1"} aria-label={title}>
      {title && <h2 className="pt-3 pb-1 text-[0.8125rem] font-semibold text-ink-3">{title}</h2>}
      <ul>
        {tools.map((x, i) => {
          const icon = iconFor(x.emoji);
          return (
          <li key={x.id}>
            <button
              type="button"
              className="tool-row press"
              onClick={() => {
                vibrate("tap");
                if (x.go) x.go();
                else setOpen(x.id);
              }}
            >
              <span className="tool-emoji" data-icon={icon ? "1" : undefined} style={{ "--hue": x.hue ?? HUES[i % HUES.length] } as CSSProperties} aria-hidden>
                {icon ? <Icon name={icon} className={grid ? "size-7" : "size-[18px]"} /> : x.emoji}
              </span>
              <span className="tool-name min-w-0 flex-1 truncate text-start text-[0.9375rem] font-semibold text-ink">{x.title}</span>
              <Icon name="chevronRight" className="tool-chev size-4 text-ink-3" />
            </button>
          </li>
          );
        })}
      </ul>
      <Sheet open={current != null} onClose={() => setOpen(null)} title={current?.title ?? ""} bare>
        <div className="tool-body" data-title={current?.title} data-empty={t("tool.empty")}>{current && <Safe name={current.id}>{current.render()}</Safe>}</div>
      </Sheet>
    </section>
  );
}
