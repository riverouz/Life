import { INK, SKIN } from "@/components/us/pea/draw";
import { wrap } from "./book";
import type { Role } from "./types";

/** A finished story as one picture, like a page of a comic: four scenes with what everyone said. Drawn on this phone. */
export type CardScene = { air: string; what: string; /** The scene, the two of them and what stands in front, as SVG. */ layers: string[]; lines: { role: Role; text: string; left: boolean }[] };
export const CARD_W = 1080, CARD_H = 1428;
const PAD = 24, GAP = 20, HEAD = 124, W = (CARD_W - PAD * 2 - GAP) / 2, H = 620, PIC = (W * 250) / 360;
const FONT = '"Baloo Bhaijaan 2 Variable", sans-serif';

const picture = (svg: string) => new Promise<HTMLImageElement | null>((done) => {
  let settled = false;
  const finish = (img: HTMLImageElement | null) => {
    if (settled) return;
    settled = true;
    clearTimeout(tm);
    done(img);
  };
  const tm = setTimeout(() => finish(null), 4000);
  const i = new Image();
  i.onload = () => finish(i);
  i.onerror = () => finish(null);
  i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
});
function roundedRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (typeof g.roundRect === "function") {
    g.roundRect(x, y, w, h, r);
    return;
  }
  const rad = Math.min(r, w / 2, h / 2);
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}
/** What is on the screen, as text a picture can be made of. */
export function svgText(el: SVGSVGElement): string {
  const c = el.cloneNode(true) as SVGSVGElement;
  c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  c.setAttribute("width", "1080");
  c.setAttribute("height", "750");
  return new XMLSerializer().serializeToString(c);
}

export async function storyCard(title: string, rtl: boolean, scenes: readonly CardScene[]): Promise<HTMLCanvasElement | null> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const g = canvas.getContext("2d");
  if (!g) return null;
  await document.fonts?.ready;
  const layers = await Promise.all(scenes.map((s) => Promise.all(s.layers.map(picture))));
  g.fillStyle = "#d8ebfb";
  g.fillRect(0, 0, CARD_W, CARD_H);
  g.direction = rtl ? "rtl" : "ltr";
  g.textBaseline = "middle";
  const words = (text: string, size: number, weight: number, wide: number) => {
    g.font = `${weight} ${size}px ${FONT}`;
    const cut = (w: number) => wrap((s) => g.measureText(s).width, text, w);
    let rows = cut(wide);
    // Narrower for as long as it takes no more lines, so no word is left alone at the end.
    for (let w = wide * 0.94, next = cut(w); rows.length > 1 && next.length === rows.length && w > wide * 0.45; w -= wide * 0.05, next = cut(w)) rows = next;
    return { rows, wide: Math.max(0, ...rows.map((r) => g.measureText(r).width)), size, step: size * 1.24 };
  };
  const write = (t: ReturnType<typeof words>, mid: number, top: number, colour: string) => {
    g.fillStyle = colour;
    g.textAlign = "center";
    t.rows.forEach((r, i) => g.fillText(r, mid, top + t.step * (i + 0.5) + t.size * 0.06));
  };
  write(words(title, 60, 800, CARD_W - 120), CARD_W / 2, 26, INK);
  scenes.forEach((s, i) => {
    // The page is read like the words on it: from the right in Arabic.
    const col = i % 2, x = PAD + ((rtl ? 1 - col : col) * (W + GAP)), y = HEAD + Math.floor(i / 2) * (H + GAP);
    g.save();
    g.beginPath();
    roundedRect(g, x, y, W, H, 44);
    g.clip();
    g.fillStyle = s.air;
    g.fillRect(x, y, W, H);
    for (const l of layers[i]) if (l) g.drawImage(l, x, y + H - PIC, W, PIC);
    const what = words(s.what, 30, 700, W - 78), tall = what.rows.length * what.step + 18;
    g.fillStyle = "rgb(27 36 69 / 0.86)";
    g.beginPath();
    roundedRect(g, x + (W - what.wide) / 2 - 24, y + 18, what.wide + 48, tall, 26);
    g.fill();
    write(what, x + W / 2, y + 27, "#fff");
    // From the heads up, so the words are always near the one who says them.
    let foot = y + H - PIC + 86;
    [...s.lines].reverse().forEach((b) => {
      const t = words(b.text, 36, 700, W * 0.76), w = Math.max(110, t.wide + 48), h = t.rows.length * t.step + 24;
      const bx = b.left ? x + 18 : x + W - 18 - w, by = foot - h, tip = b.left ? bx + 52 : bx + w - 52;
      g.fillStyle = SKIN[b.role][0];
      g.beginPath();
      g.moveTo(tip - 14, by + h - 3);
      g.lineTo(tip + 14, by + h - 3);
      g.lineTo(tip, by + h + 16);
      g.fill();
      g.beginPath();
      roundedRect(g, bx, by, w, h, 30);
      g.fillStyle = "#fff";
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = SKIN[b.role][0];
      g.stroke();
      write(t, bx + w / 2, by + 12, INK);
      foot = by - 22;
    });
    g.restore();
  });
  return canvas;
}
