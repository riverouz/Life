"use client";
import { useRef, useState } from "react";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";
import { normalizeNum } from "@/lib/num";
import { Icon } from "../Icon";

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line py-1 last:border-0">
      <span className="font-medium">{label}</span>
      {children}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`press relative h-8 w-14 rounded-full ${checked ? "bg-accent" : "bg-line"}`}
    >
      <span className={`knob absolute top-1 start-1 size-6 rounded-full bg-white shadow ${checked ? "knob-on" : ""}`} />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl bg-sunken p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`press min-h-10 rounded-lg px-3 text-sm font-semibold ${value === o.value ? "bg-card text-ink shadow-sm" : "text-ink-2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, min, max, onChange, suffix }: { value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2">
      <button disabled={value <= min} onClick={() => { vibrate("tick"); onChange(Math.max(min, value - 1)); }} aria-label={t("a11y.less")} className="press grid size-11 place-items-center rounded-xl bg-sunken disabled:opacity-40">
        <Icon name="minus" />
      </button>
      <span className="tabular min-w-6 text-center text-lg font-bold">{value}</span>
      <button disabled={value >= max} onClick={() => { vibrate("tick"); onChange(Math.min(max, value + 1)); }} aria-label={t("a11y.more")} className="press grid size-11 place-items-center rounded-xl bg-sunken disabled:opacity-40">
        <Icon name="plus" />
      </button>
      {suffix && <span className="tabular text-sm text-ink-2">{suffix}</span>}
    </div>
  );
}

/** Edits locally, saves on blur/enter. Empty saves null when a placeholder is given. */
export function NumberField(props: {
  value: number | null;
  suffix: string;
  min: number;
  max: number;
  step: number;
  placeholder?: string;
  /** The number itself, large, with nothing drawn around it. */
  big?: boolean;
  onSave: (v: number | null) => void;
}) {
  return <NumberInput key={String(props.value)} {...props} />;
}

function NumberInput({
  value,
  suffix,
  min,
  max,
  step,
  placeholder,
  big,
  onSave,
}: {
  value: number | null;
  suffix: string;
  min: number;
  max: number;
  step: number;
  placeholder?: string;
  /** The number itself, large, with nothing drawn around it. */
  big?: boolean;
  onSave: (v: number | null) => void;
}) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const cancelRef = useRef(false);
  const commit = () => {
    if (cancelRef.current) {
      cancelRef.current = false;
      return;
    }
    const t = normalizeNum(text);
    if (t === "" && placeholder) return onSave(null);
    const n = Number(t);
    if (Number.isFinite(n) && n >= min && n <= max) onSave(Number((Math.round(n / step) * step).toFixed(2)));
    else setText(value == null ? "" : String(value));
  };
  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
    else if (e.key === "Escape") {
      cancelRef.current = true;
      setText(value == null ? "" : String(value));
      e.currentTarget.blur();
    }
  };
  if (big) {
    return (
      <>
        <input inputMode="decimal" value={text} placeholder={placeholder} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={handleKey} className="u-big u-num" dir="ltr" />
        <small>{suffix}</small>
      </>
    );
  }
  return (
    <label className="flex items-center gap-2">
      <input
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={handleKey}
        className="tabular min-h-12 w-24 rounded-xl border border-line bg-sunken px-3 text-right"
      />
      <span className="w-6 text-sm text-ink-2">{suffix}</span>
    </label>
  );
}
