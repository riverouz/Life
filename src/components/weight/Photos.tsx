"use client";
/* eslint-disable @next/next/no-img-element -- photos are local blob URLs, nothing for the image optimizer to do */

import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/db";
import { formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { beforeAfter } from "@/lib/photoSize";
import { addPhoto, removePhoto, usePhotos } from "@/lib/photos";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, Sheet } from "../ui";

const POSES = ["front", "side", "back"] as const;
type Pose = (typeof POSES)[number];

/** A blob as an <img> src, released when it's no longer shown. */
function useBlobUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

function Thumb({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  const url = useBlobUrl(photo.blob);
  return (
    <button onClick={onOpen} className="press relative aspect-[3/4] overflow-hidden rounded-xl bg-sunken">
      {url && <img src={url} alt="" className="size-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-1.5 pt-4 pb-1 text-[10.5px] font-semibold text-white tabular">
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
  return (
    <div className="compare relative aspect-[3/4] overflow-hidden rounded-[22px] bg-sunken select-none" style={{ ["--pos" as string]: `${pos}%` }}>
      {b && <img src={b} alt={t("photo.after")} className="absolute inset-0 size-full object-cover" />}
      {a && <img src={a} alt={t("photo.before")} className="compare-top absolute inset-0 size-full object-cover" />}
      <span className="compare-line" aria-hidden />
      <span className="compare-knob" aria-hidden>
        ⇆
      </span>
      <span className="glass-chip absolute top-2 start-2 rounded-full px-2.5 py-1 text-[12px] font-bold">
        {formatDay(before.day, { day: "numeric", month: "short" })}
        {kgA != null && ` · ${kgA.toFixed(1)}`}
      </span>
      <span className="glass-chip absolute top-2 end-2 rounded-full px-2.5 py-1 text-[12px] font-bold">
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
        className="compare-range absolute inset-0 size-full cursor-ew-resize opacity-0"
        dir="ltr"
      />
    </div>
  );
}

export function ProgressPhotos({ today, kgOn }: { today: Day; kgOn: (d: Day) => number | null }) {
  const { t } = useI18n();
  const photos = usePhotos("progress");
  const [pose, setPose] = useState<Pose>("front");
  const [open, setOpen] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const openUrl = useBlobUrl(open?.blob);
  if (!photos) return null;
  const mine = photos.filter((p) => p.tag === pose);
  const pair = beforeAfter(photos, pose);
  const takenToday = mine.some((p) => p.day === today);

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
    }
  };

  return (
    <>
      <Card>
        <CardTitle icon="📸" tone="body" sub={t("photo.sub")}>
          {t("photo.title")}
        </CardTitle>
        <div className="mb-3 grid grid-cols-3 gap-1.5" role="radiogroup">
          {POSES.map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={pose === p}
              onClick={() => {
                vibrate("tick");
                setPose(p);
              }}
              className={`press min-h-10 rounded-xl text-[13.5px] font-bold ${pose === p ? "bg-body on-fill" : "bg-sunken text-ink-2"}`}
            >
              {t(`photo.${p}` as Key)}
            </button>
          ))}
        </div>
        {pair ? (
          <Compare key={`${pair.before.id}-${pair.after.id}`} before={pair.before} after={pair.after} kgOn={kgOn} />
        ) : (
          <div className="grid aspect-[16/10] place-items-center rounded-[22px] border border-dashed border-line p-4 text-center">
            <p className="text-[14px] leading-relaxed text-ink-2">{mine.length ? t("photo.needTwo") : t("photo.empty")}</p>
          </div>
        )}
        <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button className="btn-gold mt-3 w-full" disabled={busy} onClick={() => input.current?.click()}>
          📷 {takenToday ? t("photo.again") : t("photo.take", { pose: t(`photo.${pose}` as Key) })}
        </Button>
        <p className="mt-2 text-[12.5px] text-ink-3">{t("photo.tip")}</p>
        {mine.length > 0 && (
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {[...mine].reverse().map((p) => (
              <Thumb key={p.id} photo={p} onOpen={() => setOpen(p)} />
            ))}
          </div>
        )}
      </Card>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? formatDay(open.day, { weekday: "long", day: "numeric", month: "long" }) : ""}>
        {openUrl && <img src={openUrl} alt="" className="max-h-[60vh] w-full rounded-2xl object-contain" />}
        <Button
          variant="soft"
          className="mt-3 w-full text-rose"
          onClick={() => {
            if (!open) return;
            vibrate("warn");
            void removePhoto(open.id);
            setOpen(null);
          }}
        >
          {t("photo.delete")}
        </Button>
      </Sheet>
    </>
  );
}
