"use client";
/* eslint-disable @next/next/no-img-element -- photos are local blob URLs, nothing for the image optimizer to do */

import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { beforeAfter } from "@/lib/photoSize";
import { addPhoto, removePhoto, restorePhoto, useBlobUrl, usePhotos } from "@/lib/photos";
import { saveFile } from "@/lib/saveFile";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { nextTabId } from "../Segments";
import { Button, Card, CardTitle, Sheet } from "../ui";

const POSES = ["front", "side", "back"] as const;
type Pose = (typeof POSES)[number];

function Thumb({ photo, onOpen, badge }: { photo: Photo; onOpen: () => void; badge?: string }) {
  const url = useBlobUrl(photo.blob);
  const date = formatDay(photo.day, { day: "numeric", month: "long" });
  return (
    <button data-paper onClick={onOpen} aria-label={badge ? `${date}, ${badge}` : date} className="press relative aspect-[3/4] overflow-hidden rounded-xl bg-sunken">
      {badge && <span className="glass-chip absolute top-1 start-1 rounded-full px-1.5 text-[0.625rem] font-bold" aria-hidden>{badge}</span>}
      {url && <img src={url} alt="" className="size-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-1.5 pt-4 pb-1 text-[0.6562rem] font-semibold text-white tabular">
        {formatDay(photo.day, { day: "numeric", month: "short" })}
      </span>
    </button>
  );
}

/** Drag the handle to wipe between the first and the latest photo. */
function Compare({ before, after, kgOn }: { before: Photo; after: Photo; kgOn: (d: Day) => number | null }) {
  const { t } = useI18n();
  const a = useBlobUrl(before.blob);
  const b = useBlobUrl(after.blob);
  const [pos, setPos] = useState(50);
  const kgA = kgOn(before.day);
  const kgB = kgOn(after.day);
  const days = daysBetween(before.day, after.day);
  const diff = kgA != null && kgB != null ? Math.round((kgB - kgA) * 10) / 10 : null;
  const apart = days >= 14 ? t("photo.weeks", { n: Math.round(days / 7) }) : t("photo.days", { n: days });
  return (
    <>
    <div className="compare relative aspect-[3/4] overflow-hidden rounded-[22px] bg-sunken select-none" style={{ ["--pos" as string]: `${pos}%` }}>
      {b && <img src={b} alt={t("photo.after")} className="absolute inset-0 size-full object-cover" />}
      {a && <img src={a} alt={t("photo.before")} className="compare-top absolute inset-0 size-full object-cover" />}
      <span className="compare-line" aria-hidden />
      <span className="compare-knob" aria-hidden>
        ⇆
      </span>
      <span className="glass-chip absolute top-2 start-2 rounded-full px-2.5 py-1 text-[0.75rem] font-bold">
        {formatDay(before.day, { day: "numeric", month: "short" })}
        {kgA != null && ` · ${kgA.toFixed(1)}`}
      </span>
      <span className="glass-chip absolute top-2 end-2 rounded-full px-2.5 py-1 text-[0.75rem] font-bold">
        {formatDay(after.day, { day: "numeric", month: "short" })}
        {kgB != null && ` · ${kgB.toFixed(1)}`}
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Math.round(v / 10) !== Math.round(pos / 10)) vibrate("tick");
          setPos(v);
        }}
        aria-label={t("photo.compare")}
        aria-valuetext={`${t("photo.before")} ${100 - pos}%, ${t("photo.after")} ${pos}%`}
        className="compare-range absolute inset-0 size-full cursor-ew-resize opacity-0"
        dir="ltr"
      />
    </div>
    <p className="mt-2 text-center text-[0.875rem] font-semibold text-ink-2">
      {diff != null && <span className={`tabular ${diff < 0 ? "text-food" : diff > 0 ? "text-warm" : ""}`}>{t("report.weightVal", { n: (diff > 0 ? "+" : "") + diff })} · </span>}
      {apart}
    </p>
    </>
  );
}

/** Your chosen pair when it still makes sense (two different days), else first and latest. */
function pickPair(mine: Photo[], pick: { before?: string; after?: string } | undefined, auto: { before: Photo; after: Photo } | null) {
  if (!auto) return null;
  const before = mine.find((p) => p.id === pick?.before) ?? auto.before;
  const after = mine.find((p) => p.id === pick?.after) ?? auto.after;
  if (before.day === after.day) return auto;
  return before.day < after.day ? { before, after } : { before: after, after: before };
}

/**
 * Progress photos. "view" (Journey) compares before and after and only reads;
 * "log" (Today, under More to log) takes and deletes photos.
 */
export function ProgressPhotos({ today, kgOn, mode = "view" }: { today: Day; kgOn?: (d: Day) => number | null; mode?: "view" | "log" }) {
  const log = mode === "log";
  const { t, lang } = useI18n();
  const photos = usePhotos("progress");
  const [pose, setPose] = useState<Pose>("front");
  const [open, setOpen] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [sureDelete, setSureDelete] = useState(false);
  const [chosen, setChosen] = useState<Partial<Record<Pose, { before?: string; after?: string }>>>({});
  const input = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const openUrl = useBlobUrl(open?.blob);
  useEffect(() => {
    if (!sureDelete) return;
    const id = window.setTimeout(() => setSureDelete(false), 3500);
    return () => window.clearTimeout(id);
  }, [sureDelete]);
  if (!photos) return null;
  const mine = photos.filter((p) => p.tag === pose);
  const pair = pickPair(mine, chosen[pose], beforeAfter(photos, pose));
  const takenToday = mine.some((p) => p.day === today);
  const lastDay = photos.reduce<Day | null>((a, p) => (a == null || p.day > a ? p.day : a), null);
  const since = lastDay ? daysBetween(lastDay, today) : null;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      await addPhoto("progress", today, pose, file);
      vibrate("done");
      falconReact("log");
      toast("📸", t("photo.saved"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
      if (galleryInput.current) galleryInput.current.value = "";
    }
  };

  return (
    <>
      <Card className="st-paper" data-paper>
        <CardTitle icon="📸" tone="body">
          {t("photo.title")}
        </CardTitle>
        <div
          className="mb-3 grid grid-cols-3 gap-1.5"
          role="radiogroup"
          aria-label={t("photo.title")}
          onKeyDown={(e) => {
            const next = nextTabId(POSES, pose, e.key, lang === "ar");
            if (!next || next === pose) return;
            e.preventDefault();
            vibrate("tick");
            setPose(next);
            const idx = POSES.indexOf(next);
            e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[idx]?.focus();
          }}
        >
          {POSES.map((p) => (
            <button
              key={p}
              data-paper
              role="radio"
              aria-checked={pose === p}
              onClick={() => {
                vibrate("tick");
                setPose(p);
              }}
              className={`press min-h-10 rounded-xl text-[0.8438rem] font-bold ${pose === p ? "bg-body on-fill" : "bg-sunken text-ink-2"}`}
            >
              {t(`photo.${p}` as Key)}
            </button>
          ))}
        </div>
        {pair && !log ? (
          <Compare key={`${pair.before.id}-${pair.after.id}`} before={pair.before} after={pair.after} kgOn={kgOn ?? (() => null)} />
        ) : pair && log ? (
          <details className="mb-3">
            <summary data-paper className="cursor-pointer rounded-xl bg-sunken px-3 py-2 text-center text-sm font-bold text-accent">{t("photo.compare")}</summary>
            <div className="mt-2"><Compare key={`${pair.before.id}-${pair.after.id}`} before={pair.before} after={pair.after} kgOn={kgOn ?? (() => null)} /></div>
          </details>
        ) : (
          <div className="grid aspect-[16/10] place-items-center rounded-[22px] bg-sunken p-4 text-center">
            <p className="text-[0.875rem] leading-relaxed text-ink-2">{mine.length ? t("photo.needTwo") : t(log ? "photo.empty" : "photo.emptyView")}</p>
          </div>
        )}
        {log && <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />}
        {log && <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />}
        {log && (
          <>
            <Button className="btn-gold w-full" disabled={busy} onClick={() => input.current?.click()}>
              <Icon name="camera" className="size-6 shrink-0" /> {takenToday ? t("photo.again") : t("photo.take", { pose: t(`photo.${pose}` as Key) })}
            </Button>
            <Button variant="soft" className="mt-2 w-full" disabled={busy} onClick={() => galleryInput.current?.click()}>
              {lang === "ar" ? "🖼️ اختر من الاستوديو" : "🖼️ Pick from gallery"}
            </Button>
          </>
        )}
        <p className={`mt-2 text-[0.7812rem] ${since != null && since >= 7 ? "font-semibold text-gold" : "text-ink-3"}`}>
          {since != null && since >= 7 ? t("photo.due", { n: since }) : t("photo.tip")}
        </p>
        {mine.length > 0 && (
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {[...mine].reverse().map((p) => (
              <Thumb
                key={p.id}
                photo={p}
                onOpen={() => { setSureDelete(false); setOpen(p); }}
                badge={pair?.before.id === p.id ? t("photo.before") : pair?.after.id === p.id ? t("photo.after") : undefined}
              />
            ))}
          </div>
        )}
      </Card>
      <Sheet open={!!open} onClose={() => { setSureDelete(false); setOpen(null); }} title={open ? formatDay(open.day, { weekday: "long", day: "numeric", month: "long" }) : ""}>
        {openUrl && <img src={openUrl} alt="" className="max-h-[55vh] w-full rounded-2xl object-contain" />}
        {open && !log && mine.length >= 2 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["before", "after"] as const).map((side) => {
              const on = (side === "before" ? pair?.before.id : pair?.after.id) === open.id;
              return (
                <Button
                  key={side}
                  variant="soft"
                  aria-pressed={on}
                  className={on ? "ring-2 ring-accent" : ""}
                  onClick={() => {
                    vibrate("tick");
                    setChosen((c) => ({ ...c, [pose]: { ...c[pose], [side]: open.id } }));
                    setOpen(null);
                  }}
                >
                  {t(side === "before" ? "photo.useBefore" : "photo.useAfter")}
                </Button>
              );
            })}
          </div>
        )}
        {open && (
          <Button
            variant="soft"
            className="mt-3 w-full"
            onClick={() => {
              vibrate("tap");
              void saveFile(open.blob, `progress-${open.tag}-${open.day}.jpg`);
            }}
          >
            {lang === "ar" ? "💾 حفظ الصورة" : "💾 Save photo"}
          </Button>
        )}
        {log && <Button
          variant="soft"
          className="mt-3 w-full text-rose"
          onClick={() => {
            if (!open) return;
            if (!sureDelete) {
              vibrate("tick");
              setSureDelete(true);
              return;
            }
            const snap = open;
            vibrate("warn");
            void removePhoto(snap.id);
            offerUndo(formatDay(snap.day, { day: "numeric", month: "short" }), () => restorePhoto(snap));
            setSureDelete(false);
            setOpen(null);
          }}
        >
          {sureDelete ? (lang === "ar" ? "اضغط مرة ثانية للحذف" : "Tap again to delete") : t("photo.delete")}
        </Button>}
      </Sheet>
    </>
  );
}
