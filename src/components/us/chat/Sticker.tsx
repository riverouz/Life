"use client";
import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { POSE_NAMES } from "@/lib/duo/poseNames";
import type { Role, Sticker } from "@/lib/duo/types";
import { onPeasMove, peasMove } from "@/lib/peas";
import { Bean, isFace } from "../Bean";
import { Photo } from "../parts";
import { FRAME, isPair, isPose, poseShow, poseStill, ROOM, type PoseId } from "../pea/poses";
import { mount, paintOnce } from "../pea/stage";
import type { Us } from "../useUs";

/** One of the drawn stickers, alive. `size` is its width; `turned` looks towards the left of the screen. */
export function Pose({ id, role, turned = false, size, className = "" }: { id: PoseId; role: Role; turned?: boolean; size: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), moves = useSyncExternalStore(onPeasMove, peasMove, () => true);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const show = poseShow(id, role, turned);
    if (moves) return mount(c, show);
    poseStill(show, id);
    paintOnce(c, show);
  }, [id, role, turned, moves]);
  const [l, t, w, h] = isPair(id) ? FRAME.two : FRAME.one, r = isPair(id) ? ROOM.two : ROOM.one;
  return (
    <span className={`sk-pose u-live ${className}`} style={{ "--w": `${size}px`, aspectRatio: `${w} / ${h}` } as CSSProperties} aria-hidden>
      <canvas ref={canvas} style={{ left: `${(100 * (r[0] - l)) / w}%`, top: `${(100 * (r[1] - t)) / h}%`, width: `${(100 * r[2]) / w}%`, height: `${(100 * r[3]) / h}%` }} />
    </span>
  );
}

/** How much of the sticker's long side the character beside it takes. */
export const BESIDE = 0.35;
/** One made from a photo, as large as fits in a square of `size`. The character beside it is the one who made it. */
export function Own({ sticker: x, role, size, className = "" }: { sticker: Sticker; role: Role; size: number; className?: string }) {
  const k = size / Math.max(x.w, x.h);
  return (
    <span className={`sk-own ${className}`} style={{ width: Math.round(x.w * k), height: Math.round(x.h * k) }}>
      <Photo path={x.photo} />
      {isFace(x.face) && <Bean role={role} face={x.face} size={Math.round(size * BESIDE)} />}
    </span>
  );
}

export const roleAt = (us: Us, seat: 0 | 1): Role => us.s.members.find((m) => m.seat === seat)?.role ?? us.myRole;
export const BIG = { face: 112, pose: 156, pair: 212, own: 168 };
/** Small enough for a round button. */
export const inRound = (m: Record<string, unknown>): number => (m.own ? 46 / BIG.own : isPose(m.pose) ? (isPair(m.pose) ? 52 / BIG.pair : 46 / BIG.pose) : 50 / BIG.face);

/** Whatever a sticker message holds. Null when there is nothing to show of it. */
export function StickerOf({ us, meta, role, mine, k = 1, className = "" }: { us: Us; meta: Record<string, unknown>; /** Who sent it. */ role: Role; mine: boolean; /** 1 is its size in the chat. */ k?: number; className?: string }) {
  if (typeof meta.own === "string") {
    const x = us.s.stickers.find((q) => q.id === meta.own);
    // It may still be on its way: its place is kept.
    if (!x) return <span className={className} style={{ display: "block", width: BIG.own * k, height: BIG.own * k }} />;
    return x.gone_at ? null : <Own sticker={x} role={roleAt(us, x.seat)} size={BIG.own * k} className={className} />;
  }
  // They face each other across the chat.
  if (isPose(meta.pose)) return <Pose id={meta.pose} role={role} turned={mine === (us.dir !== "rtl")} size={(isPair(meta.pose) ? BIG.pair : BIG.pose) * k} className={className} />;
  return isFace(meta.face) ? <Bean role={role} face={meta.face} size={BIG.face * k} bust className={className} /> : null;
}
export const nameOf = (us: Us, meta: Record<string, unknown>): string => (typeof meta.own === "string" ? us.w("sk.own") : isPose(meta.pose) ? POSE_NAMES[meta.pose][us.lang === "ar" ? 1 : 0] : String(meta.face ?? ""));
