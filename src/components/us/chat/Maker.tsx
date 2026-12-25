"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { areaOf, bounds, fromPath, lift, open, OUT, pack, people, rim, ringPath, shapePath, smooth, within, LINE, RIM, type Mask, type P, type Shape } from "@/lib/cutout/cut";
import { addSticker, sendSticker } from "@/lib/duo/stickers";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { BESIDE } from "./Sticker";

/** Who may stand beside it. */
const BESIDES: Face[] = ["love", "kiss", "laugh", "wink", "star", "cool"];
/** Where the sticker lies on the stage, in its pixels. */
type Spot = { x: number; y: number; w: number; h: number };
type Cut = { canvas: HTMLCanvasElement; /** Its left top corner and width in the photo's own pixels. */ x: number; y: number; w: number };

/** A photo becomes a sticker: the people in it by themselves, or what a finger goes around, or a heart or a circle. */
export function Maker({ us, photo: blob, onClose, onSent }: { us: Us; photo: Blob; onClose: () => void; onSent: (id: string) => void }) {
  const { w, myRole } = us;
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  /** Undefined while it is still being looked for. */
  const [found, setFound] = useState<Mask | null | undefined>(undefined);
  const [ring, setRing] = useState<P[] | null>(null);
  const [shape, setShape] = useState<Shape>("cut");
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [face, setFace] = useState<Face | null>(null);
  const [busy, setBusy] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [cut, setCut] = useState<Cut | null>(null);
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const c = await open(blob).catch(() => null);
      if (gone) return;
      if (!c) return onClose();
      setPhoto(c);
      // A moment for the photo to show first.
      await new Promise((r) => setTimeout(r, 60));
      const m = await people(c).catch(() => null);
      if (!gone) setFound(m);
    })();
    return () => { gone = true; };
    // One photo, once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob]);
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const eye = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    eye.observe(el);
    return () => eye.disconnect();
  }, []);

  // What stays, worked out again only when what is asked for changes.
  useEffect(() => {
    if (!photo || shape !== "cut") return;
    const id = requestAnimationFrame(() => {
      const line = ring ? fromPath(ringPath(ring), photo.width, photo.height) : null, m = line ? within(line, found ?? null) : found;
      const c = m ? rim(lift(photo, m), m) : null;
      if (!m || !c) return setCut(null);
      const b = bounds(m.a, m.w, m.h, 0.08)!, pad = Math.ceil(OUT * RIM + OUT * LINE + 1), k = (OUT - pad * 2) / (Math.max(b.x1 - b.x0, b.y1 - b.y0) + 1);
      setCut({ canvas: c, x: b.x0 - pad / k, y: b.y0 - pad / k, w: c.width / k });
    });
    return () => cancelAnimationFrame(id);
  }, [photo, found, ring, shape]);

  const gap = 18, side = Math.max(0, Math.min(box.w, box.h) - gap * 2 - 8);
  // The photo as it lies on the stage: whole for cutting, filling the shape for a heart or a circle.
  const lay = photo && box.w ? (() => {
    if (shape === "cut") { const k = Math.min((box.w - gap * 2) / photo.width, (box.h - gap * 2) / photo.height); return { k, x: (box.w - photo.width * k) / 2, y: (box.h - photo.height * k) / 2 }; }
    const k = (side / Math.min(photo.width, photo.height)) * view.k;
    return { k, x: box.w / 2 + view.x - (photo.width * k) / 2, y: box.h / 2 + view.y - (photo.height * k) / 2 };
  })() : null;
  const spot: Spot | null = !lay ? null : shape === "cut" ? (cut ? { x: lay.x + cut.x * lay.k, y: lay.y + cut.y * lay.k, w: cut.w * lay.k, h: (cut.w * lay.k * cut.canvas.height) / cut.canvas.width } : null) : { x: (box.w - side) / 2, y: (box.h - side) / 2, w: side, h: side };

  const drawn = useRef<P[]>([]);
  const paint = () => {
    const c = canvas.current, g = c?.getContext("2d");
    if (!c || !g || !box.w) return;
    const px = Math.min(3, window.devicePixelRatio || 1);
    if (c.width !== Math.round(box.w * px) || c.height !== Math.round(box.h * px)) { c.width = Math.round(box.w * px); c.height = Math.round(box.h * px); }
    g.setTransform(px, 0, 0, px, 0, 0);
    g.clearRect(0, 0, box.w, box.h);
    if (!photo || !lay) return;
    g.imageSmoothingQuality = "high";
    const pic = () => g.drawImage(photo, lay.x, lay.y, photo.width * lay.k, photo.height * lay.k);
    if (shape === "cut") {
      const going = drawn.current.length > 1, bare = !!spot && !going;
      g.save(); g.beginPath(); g.roundRect(lay.x, lay.y, photo.width * lay.k, photo.height * lay.k, 18); g.clip(); g.globalAlpha = bare ? 0.24 : 1; pic(); g.restore();
      if (bare && cut) g.drawImage(cut.canvas, spot.x, spot.y, spot.w, spot.h);
      if (going) for (const [col, wide] of [["#fff", 9], ["#3f7bf6", 5]] as const) {
        g.lineJoin = g.lineCap = "round"; g.lineWidth = wide; g.strokeStyle = col; g.beginPath();
        drawn.current.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, lay.x + x * lay.k, lay.y + y * lay.k)); g.stroke();
      }
    } else {
      g.save(); g.globalAlpha = 0.24; pic(); g.restore();
      const p = shapePath(shape, side, (box.w - side) / 2, (box.h - side) / 2);
      g.lineJoin = "round"; g.lineWidth = side * (RIM + LINE) * 2; g.strokeStyle = "#c9d3e6"; g.stroke(p); g.lineWidth = side * RIM * 2; g.strokeStyle = "#fff"; g.stroke(p);
      g.save(); g.clip(p); g.fillStyle = "#fff"; g.fillRect(0, 0, box.w, box.h); pic(); g.restore();
    }
  };
  useLayoutEffect(paint);

  // One finger draws around something, or moves the photo in its shape; two bring it closer.
  const fingers = useRef(new Map<number, P>());
  const hold = (v: { x: number; y: number; k: number }) => {
    if (!photo) return v;
    // The shape is always full.
    const k = Math.max(1, Math.min(5, v.k)), s = (side / Math.min(photo.width, photo.height)) * k, mx = (photo.width * s - side) / 2, my = (photo.height * s - side) / 2;
    return { k, x: Math.max(-mx, Math.min(mx, v.x)), y: Math.max(-my, Math.min(my, v.y)) };
  };
  const at = (e: React.PointerEvent): P => { const r = stage.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = (e: React.PointerEvent) => {
    if (busy || !lay || !photo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    fingers.current.set(e.pointerId, p);
    if (shape === "cut") drawn.current = fingers.current.size > 1 ? [] : [[(p[0] - lay.x) / lay.k, (p[1] - lay.y) / lay.k]];
  };
  const move = (e: React.PointerEvent) => {
    const was = fingers.current.get(e.pointerId);
    if (!was || !lay || !photo) return;
    const p = at(e);
    if (shape === "cut") {
      if (fingers.current.size > 1 || !drawn.current.length || found === undefined) return;
      const q: P = [Math.max(0, Math.min(photo.width, (p[0] - lay.x) / lay.k)), Math.max(0, Math.min(photo.height, (p[1] - lay.y) / lay.k))], l = drawn.current[drawn.current.length - 1];
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) * lay.k > 3) { drawn.current.push(q); paint(); }
      return;
    }
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, p);
    setView((v) => {
      if (!other) return hold({ ...v, x: v.x + p[0] - was[0], y: v.y + p[1] - was[1] });
      const far = Math.hypot(p[0] - other[0], p[1] - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])), mid = [(p[0] + other[0]) / 2 - box.w / 2, (p[1] + other[1]) / 2 - box.h / 2], k = Math.max(1, Math.min(5, v.k * far)), f = k / v.k;
      return hold({ k, x: mid[0] + (v.x - mid[0]) * f + (p[0] - was[0]) / 2, y: mid[1] + (v.y - mid[1]) * f + (p[1] - was[1]) / 2 });
    });
  };
  const up = (e: React.PointerEvent) => {
    if (!fingers.current.delete(e.pointerId) || shape !== "cut" || !photo) return;
    const line = drawn.current;
    drawn.current = [];
    const r = line.length > 8 ? smooth(line) : null;
    // A tap or a scratch is no line around anything.
    if (r && areaOf(r) > photo.width * photo.height * 0.004) { vibrate("on"); setRing(r); } else paint();
  };

  const send = async () => {
    if (busy || !photo || !lay || !spot) return;
    setBusy(true);
    try {
      let c = cut?.canvas ?? null;
      if (shape !== "cut") {
        const s = document.createElement("canvas"), k = OUT / side;
        s.width = s.height = OUT;
        const g = s.getContext("2d")!, m = fromPath(shapePath(shape, OUT), OUT, OUT);
        g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, OUT, OUT);
        g.drawImage(photo, (lay.x - spot.x) * k, (lay.y - spot.y) * k, photo.width * lay.k * k, photo.height * lay.k * k);
        c = rim(lift(s, m), m);
      }
      if (!c) return;
      const id = await addSticker(await pack(c), face);
      vibrate("done");
      await sendSticker({ face: face ?? "love", own: id });
      onSent(id);
    } finally { setBusy(false); }
  };
  /** Into a heart or a circle go the faces first: whoever was found, from the top of their heads down. */
  const start = () => {
    const b = photo && found && bounds(found.a, found.w, found.h);
    if (!photo || !b) return { x: 0, y: 0, k: 1 };
    const wide = b.x1 - b.x0, least = Math.min(photo.width, photo.height), see = Math.min(least, Math.max(wide * 0.86, least * 0.45)), k = least / see, s = side / see;
    return hold({ k, x: (photo.width / 2 - (b.x0 + b.x1) / 2) * s, y: (photo.height / 2 - (b.y0 + see * 0.4)) * s });
  };
  const pick = (x: Shape) => { vibrate("tick"); setShape(x); setView(start()); };
  const beside = spot && Math.max(spot.w, spot.h) * BESIDE;

  return (
    <Over title={w("sk.new")} onClose={onClose} tone="sk-over">
      <div className="sk-stage" ref={stage} data-no-pull onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <canvas ref={canvas} aria-hidden />
        {shape === "cut" && found === undefined && <span className="sk-scan u-live" aria-hidden />}
        {face && spot && beside && <span className="sk-beside" style={{ left: spot.x + spot.w - beside, top: spot.y + spot.h - beside * 1.2424 }}><Bean key={face} role={myRole} face={face} size={beside} /></span>}
        {shape === "cut" && ring && <button className="u-round sk-undo u-pop" aria-label={w("cancel")} onPointerDown={(e) => e.stopPropagation()} onClick={() => { vibrate("off"); setRing(null); }}><Icon name="undo" className="size-6" /></button>}
      </div>
      <p className="sk-hint" role="status">{shape !== "cut" ? w("sk.move") : found === undefined ? w("sk.cutting") : w("sk.draw")}</p>
      <div className="sk-tools">
        <div className="sk-shapes" role="radiogroup">
          {(["cut", "heart", "circle"] as const).map((x) => <button key={x} role="radio" aria-checked={shape === x} aria-label={w(`sk.${x}`)} onClick={() => pick(x)}>{x === "cut" ? <Icon name="scissors" className="size-7" /> : x === "heart" ? <Icon name="heart" className="size-7" /> : <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="8.5" /></svg>}</button>)}
        </div>
        <div className="sk-faces">{BESIDES.map((f) => <button key={f} aria-pressed={face === f} aria-label={f} onClick={() => { vibrate("tick"); setFace(face === f ? null : f); }}><Bean role={myRole} face={f} size={46} bust /></button>)}</div>
        <button className="u-btn u-btn-blue" disabled={!spot || busy} onClick={() => void send()}><Icon name="send" className="size-6" />{w("send")}</button>
      </div>
    </Over>
  );
}
