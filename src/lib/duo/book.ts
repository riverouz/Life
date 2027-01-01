import type { Day } from "../dates";
import { drawPea, INK, SKIN } from "@/components/us/pea/draw";
import { Pea, type Face } from "@/components/us/pea/pea";
import { headOf } from "./flower";
import { gardenOf, lookOf, type Bloom } from "./garden";
import { COLORS, type Stroke } from "./games/words";
import type { Role } from "./types";

/**
 * The wedding book: A5 pages drawn on this phone, one after the other, each kept as a JPEG.
 * It knows nothing about the app's state. What goes on the pages comes in as plain blocks.
 */
export const PW = 1165, PH = 1654; // A5 at 200 dots an inch
/** The Android app takes a file of up to 25 MB, so a long book saves its pages a little lighter. */
const FILE_MAX = 23 * 1024 * 1024;
const PAD = 96, WIDE = PW - PAD * 2, GAP = 22, FOOT = 130;
export type BookBlock =
  | { k: "meal"; two: (string | null)[]; label: string; names: (string | null)[] }
  | { k: "said"; ask: string; two: { role: Role; text: string }[] }
  | { k: "draw"; strokes: Stroke[]; word: string; by: Role }
  | { k: "pic"; path: string }
  | { k: "line"; role: Role; text: string };
export type BookDay = { day: Day; title: string; sub: string; kind?: string; bloomed: boolean; hearts: Role[]; blocks: BookBlock[] };
export type BookText = { names: string; date: string; rtl: boolean; end: [n: string, label: string][] };
export type BookIn = { text: BookText; days: BookDay[]; blooms: Bloom[]; wedding: Day | null; photo: (path: string) => Promise<string | null> };
type Ctx = CanvasRenderingContext2D;
export type Put = { b: BookBlock; x: number; w: number };
export type Row = { h: number; items: Put[] };

const FONT = '"Baloo Bhaijaan 2 Variable", sans-serif';
const font = (g: Ctx, size: number, weight = 700) => { g.font = `${weight} ${size}px ${FONT}`; };
/** Words into lines no wider than `w`. A single word too long for a line is broken where it has to be. */
export function wrap(measure: (s: string) => number, text: string, w: number): string[] {
  const out: string[] = [];
  let line = "";
  for (let word of text.trim().split(/\s+/)) {
    if (line && measure(`${line} ${word}`) <= w) { line += ` ${word}`; continue; }
    if (line) out.push(line);
    while (measure(word) > w && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && measure(word.slice(0, n)) > w) n--;
      out.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  if (line) out.push(line);
  return out;
}
const lines = (g: Ctx, text: string, w: number) => wrap((s) => g.measureText(s).width, text, w);

/** Pairs small things side by side and gives what's left a full row, then says how tall each row is. */
export function rowsOf(g: Ctx, blocks: readonly BookBlock[]): Row[] {
  const rows: Row[] = [];
  const half = (WIDE - GAP) / 2;
  const run = (k: "meal" | "draw" | "pic", tall: number, small: number) => {
    const list = blocks.filter((b) => b.k === k);
    let i = 0;
    if (list.length % 2) rows.push({ h: tall, items: [{ b: list[i++], x: PAD, w: WIDE }] });
    for (; i < list.length; i += 2) rows.push({ h: small, items: [{ b: list[i], x: PAD, w: half }, { b: list[i + 1], x: PAD + half + GAP, w: half }] });
  };
  run("meal", 520, 400);
  for (const b of blocks) if (b.k === "said") rows.push({ h: said(g, b, 0, 0, WIDE, false, false), items: [{ b, x: PAD, w: WIDE }] });
  run("draw", 620, 520);
  run("pic", 620, 420);
  for (const b of blocks) if (b.k === "line") rows.push({ h: spoken(g, b, 0, 0, WIDE, false, false), items: [{ b, x: PAD, w: WIDE }] });
  return rows;
}
const HEAD = 150;
type Placed = { y: number; head?: BookDay; row?: Row };
/** Days down the pages: a date never stands at the foot of a page without something under it. */
export function pagesOf(days: readonly { day: BookDay; rows: Row[] }[]): Placed[][] {
  const pages: Placed[][] = [];
  let page: Placed[] = [], y = PAD;
  // Pictures grow into the room a page has left, so no page ends half empty.
  const turn = () => {
    if (!page.length) return;
    const free = PH - FOOT - (y - GAP), pics = page.filter((p) => p.row && p.row.items[0].b.k !== "said" && p.row.items[0].b.k !== "line");
    const tall = pics.reduce((n, p) => n + p.row!.h, 0), more = Math.min(free, tall * 0.7);
    let down = 0;
    pages.push(page.map((p) => {
      const grow = pics.includes(p) && tall > 0 ? (more * p.row!.h) / tall : 0;
      const out = { ...p, y: p.y + down, row: p.row && { ...p.row, h: p.row.h + grow } };
      down += grow;
      return out;
    }));
    page = [];
    y = PAD;
  };
  for (const { day, rows } of days) {
    if (!rows.length) continue;
    if (y > PAD) y += 46;
    if (y + HEAD + rows[0].h > PH - FOOT) turn();
    page.push({ y, head: day });
    y += HEAD;
    for (const row of rows) {
      if (y + row.h > PH - FOOT) turn();
      page.push({ y, row });
      y += row.h + GAP;
    }
  }
  turn();
  return pages;
}

function roundedRect(g: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  if (typeof g.roundRect === "function") {
    g.roundRect(x, y, w, h, r);
    return;
  }
  const [tl, tr, br, bl] = Array.isArray(r) ? [r[0] ?? 0, r[1] ?? 0, r[2] ?? 0, r[3] ?? 0] : [r, r, r, r];
  const cap = (v: number) => Math.max(0, Math.min(v, w / 2, h / 2));
  const cTL = cap(tl), cTR = cap(tr), cBR = cap(br), cBL = cap(bl);
  g.moveTo(x + cTL, y);
  g.arcTo(x + w, y, x + w, y + h, cTR);
  g.arcTo(x + w, y + h, x, y + h, cBR);
  g.arcTo(x, y + h, x, y, cBL);
  g.arcTo(x, y, x + w, y, cTL);
  g.closePath();
}
const box = (g: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); roundedRect(g, x, y, w, h, r); g.fill(); };
const pea = (g: Ctx, role: Role, x: number, y: number, size: number, face: Face, flip: 1 | -1 = 1) => {
  g.save(); g.translate(x, y); g.scale(size / 130, size / 130); g.direction = "ltr";
  drawPea(g, new Pea(role, { face, look: 3 * flip, x: 0, y: 0 }));
  g.restore();
};
const image = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  let settled = false;
  const finish = (img: HTMLImageElement | null) => {
    if (settled) return;
    settled = true;
    clearTimeout(tm);
    done(img);
  };
  const tm = setTimeout(() => finish(null), 6000);
  const i = new Image();
  i.onload = () => finish(i);
  i.onerror = () => finish(null);
  i.src = src;
});
const svg = (inner: string, view: string, w: number, h: number) => image(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w}" height="${h}">${inner}</svg>`)}`);
/** A picture that fills its frame, cut at the edges. */
const cover = (g: Ctx, i: HTMLImageElement | null, x: number, y: number, w: number, h: number, r: number | number[]) => {
  g.save(); g.beginPath(); roundedRect(g, x, y, w, h, r); g.clip();
  g.fillStyle = "#eef2fa"; g.fillRect(x, y, w, h);
  if (i && i.naturalWidth > 0 && i.naturalHeight > 0) { const k = Math.max(w / i.naturalWidth, h / i.naturalHeight), iw = i.naturalWidth * k, ih = i.naturalHeight * k; g.drawImage(i, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
  g.restore();
};
const TINT: Record<Role, string> = { bride: "#ffe9a8", groom: "#d3e1ff" };

function said(g: Ctx, b: Extract<BookBlock, { k: "said" }>, x: number, y: number, w: number, paint: boolean, rtl: boolean): number {
  font(g, 44, 800);
  const ask = lines(g, b.ask, w - 96);
  font(g, 38, 700);
  const says = b.two.map((p) => { const l = lines(g, p.text, w * 0.62); return { ...p, l, wide: Math.max(0, ...l.map((s) => g.measureText(s).width)) + 76, h: Math.max(1, l.length) * 50 + 36 }; });
  const h = 40 + ask.length * 56 + 22 + says.reduce((n, p) => n + Math.max(p.h, 104) + 16, 0) + 22;
  if (!paint) return h;
  box(g, x, y, w, h, 56, "#ffdcd2");
  g.fillStyle = INK; g.textAlign = "center"; font(g, 44, 800);
  ask.forEach((s, i) => g.fillText(s, x + w / 2, y + 78 + i * 56));
  let at = y + 40 + ask.length * 56 + 22;
  says.forEach((p, i) => {
    const row = Math.max(p.h, 104), start = (i === 0) !== rtl; // the first of them on the reading side
    const px = start ? x + 40 + 60 : x + w - 40 - 60, bx = start ? px + 78 : px - 78 - p.wide;
    pea(g, p.role, px, at + row + 6, 104, "happy", start ? 1 : -1);
    box(g, bx, at + (row - p.h) / 2, p.wide, p.h, 40, SKIN[p.role][0]);
    g.fillStyle = p.role === "groom" ? "#fff" : INK; g.textAlign = "center"; font(g, 38, 700);
    p.l.forEach((s, k) => g.fillText(s, bx + p.wide / 2, at + (row - p.h) / 2 + 55 + k * 50));
    at += row + 16;
  });
  return h;
}
function spoken(g: Ctx, b: Extract<BookBlock, { k: "line" }>, x: number, y: number, w: number, paint: boolean, rtl: boolean): number {
  font(g, 40, 600);
  const l = lines(g, b.text, w - 230), h = Math.max(128, l.length * 54 + 56);
  if (!paint) return h;
  box(g, x, y, w, h, 48, TINT[b.role]);
  pea(g, b.role, rtl ? x + w - 96 : x + 96, y + h, 104, "love", rtl ? -1 : 1);
  g.fillStyle = INK; g.textAlign = rtl ? "right" : "left"; font(g, 40, 600);
  l.forEach((s, i) => g.fillText(s, rtl ? x + w - 180 : x + 180, y + (h - l.length * 54) / 2 + 40 + i * 54));
  return h;
}

async function block(g: Ctx, { b, x, w }: Put, y: number, h: number, inp: BookIn): Promise<void> {
  const rtl = inp.text.rtl;
  const get = async (p: string | null) => { const u = p && (await inp.photo(p)); return u ? image(u) : null; };
  if (b.k === "said") return void said(g, b, x, y, w, true, rtl);
  if (b.k === "line") return void spoken(g, b, x, y, w, true, rtl);
  if (b.k === "pic") return cover(g, await get(b.path), x, y, w, h, 52);
  if (b.k === "draw") {
    box(g, x, y, w, h, 52, "#eef2fa");
    const tall = h - 124, side = Math.min(tall, w - 60);
    box(g, x + 18, y + 18, w - 36, tall + 18, 40, "#fff");
    g.save(); g.translate(x + w / 2 - side / 2, y + 27 + (tall - side) / 2); g.scale(side / 1000, side / 1000); g.lineCap = g.lineJoin = "round";
    for (const s of b.strokes) {
      g.strokeStyle = g.fillStyle = COLORS[s.c]; g.lineWidth = s.w; g.beginPath();
      if (s.p.length === 2) { g.arc(s.p[0], s.p[1], s.w / 2, 0, Math.PI * 2); g.fill(); continue; }
      g.moveTo(s.p[0], s.p[1]);
      for (let k = 2; k < s.p.length; k += 2) g.lineTo(s.p[k], s.p[k + 1]);
      g.stroke();
    }
    g.restore();
    pea(g, b.by, rtl ? x + w - 66 : x + 66, y + h, 74, "happy", rtl ? -1 : 1);
    g.fillStyle = INK; g.textAlign = rtl ? "right" : "left"; font(g, 38, 800);
    return g.fillText(b.word, rtl ? x + w - 122 : x + 122, y + h - 30, w - 160);
  }
  const named = b.names.some(Boolean), ph = named ? h - 64 : h, pw = (w - 6) / 2;
  const two = await Promise.all(b.two.map(get));
  two.forEach((i, k) => {
    const left = (k === 0) !== rtl, px = left ? x : x + pw + 6;
    cover(g, i, px, y, pw, ph, left ? [52, 0, 0, 52] : [0, 52, 52, 0]);
    if (b.names[k]) { g.fillStyle = INK; g.textAlign = "center"; font(g, 36, 700); g.fillText(b.names[k]!, px + pw / 2, y + h - 14, pw - 20); }
  });
  font(g, 32, 800);
  const lw = g.measureText(b.label).width + 56;
  box(g, x + w / 2 - lw / 2, y + ph - 76, lw, 56, 28, "#fff");
  g.fillStyle = INK; g.textAlign = "center"; g.fillText(b.label, x + w / 2, y + ph - 37);
}

const HEARTS = ["M12 20.5C5 16 2.8 12.7 2.8 9A4.7 4.7 0 0 1 12 7.2Z", "M12 20.5C19 16 21.2 12.7 21.2 9A4.7 4.7 0 0 0 12 7.2Z"];
async function heading(g: Ctx, d: BookDay, y: number, rtl: boolean): Promise<void> {
  const from = rtl ? PW - PAD : PAD, dir = rtl ? -1 : 1;
  if (d.bloomed) {
    g.fillStyle = "#8fd0a0"; g.beginPath(); g.arc(from + dir * 58, y + 62, 58, 0, Math.PI * 2); g.fill();
    const f = await svg(headOf(lookOf(d.day, d.kind)), "-12 -14 24 26", 192, 208);
    if (f) g.drawImage(f, from + dir * 58 - 48, y + 62 - 54, 96, 104);
  }
  const x = from + dir * (d.bloomed ? 140 : 0);
  g.textAlign = rtl ? "right" : "left"; g.fillStyle = INK; font(g, 58, 800); g.fillText(d.title, x, y + 60);
  g.fillStyle = "#5b6788"; font(g, 38, 600); g.fillText(d.sub, x, y + 112);
  if (d.hearts.length) {
    const both = d.hearts.length === 2;
    g.save(); g.translate(rtl ? PAD : PW - PAD - 88, y + 18); g.scale(88 / 24, 88 / 24);
    HEARTS.forEach((h, i) => { const role: Role = i ? "groom" : "bride"; if (d.hearts.includes(role)) { g.fillStyle = both ? "#ff5d4d" : SKIN[role][0]; g.fill(new Path2D(h)); } });
    if (!both) { g.strokeStyle = INK; g.lineWidth = 1.6; g.lineJoin = "round"; g.stroke(new Path2D("M12 20.5C5 16 2.8 12.7 2.8 9A4.7 4.7 0 0 1 12 7.2 4.7 4.7 0 0 1 21.2 9C21.2 12.7 19 16 12 20.5Z")); }
    g.restore();
  }
}

const hills = (g: Ctx, top: number) => {
  g.fillStyle = "#bfe3c3"; g.fill(new Path2D(`M0 ${top}Q${PW * 0.28} ${top - 190} ${PW * 0.56} ${top - 70}T${PW} ${top - 130}V${PH}H0Z`));
  g.fillStyle = "#8fd0a0"; g.fill(new Path2D(`M0 ${top + 130}Q${PW * 0.32} ${top + 20} ${PW * 0.58} ${top + 80}T${PW} ${top + 50}V${PH}H0Z`));
};
const fit = (g: Ctx, text: string, w: number, size: number) => { do font(g, size, 800); while (g.measureText(text).width > w && (size -= 6) > 50); return size; };

async function front(g: Ctx, inp: BookIn): Promise<void> {
  g.fillStyle = "#d8ecfb"; g.fillRect(0, 0, PW, PH);
  g.fillStyle = "#ffe9a8"; g.beginPath(); g.arc(PW - 190, 190, 88, 0, Math.PI * 2); g.fill();
  hills(g, 1180);
  const two = await image("/icons/two.svg");
  if (two) g.drawImage(two, PW / 2 - 440, 760, 880, 600);
  g.fillStyle = INK; g.textAlign = "center";
  const size = fit(g, inp.text.names, PW - 180, 150);
  g.fillText(inp.text.names, PW / 2, 500 + size * 0.2);
  font(g, 60, 700); g.fillText(inp.text.date, PW / 2, 640);
}

/** The last page: the garden as it stands, and what it was made of. */
async function back(g: Ctx, inp: BookIn): Promise<void> {
  g.fillStyle = "#d8ecfb"; g.fillRect(0, 0, PW, PH);
  const all = gardenOf(inp.blooms, inp.wedding).sort((a, b) => a.y - b.y);
  const plant = (f: (typeof all)[number]) => `<g transform="translate(${f.x} ${f.y}) scale(${f.size})">${f.arch ? "" : `<path d="M0 0Q1.5-8 0-15" stroke="#4fa36b" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M0-3.5Q7-4 7.5-9.5 1-9.5 0-3.5Z" fill="#4fa36b"/>`}<g transform="translate(0 ${f.arch ? 0 : -17})">${headOf(f.look)}</g></g>`;
  const arch = `<g transform="translate(195 322)"><path d="M-34 0V-44a34 34 0 0 1 68 0V0" fill="none" stroke="#fff" stroke-width="9"/><circle cx="-32" cy="-58" r="8" fill="#ff8a6b"/><circle cx="-16" cy="-75" r="9" fill="#ffd1c2"/><circle cx="6" cy="-79" r="9" fill="#ff8a6b"/><circle cx="26" cy="-66" r="8" fill="#ffd1c2"/></g>`;
  const w = PW, h = (PW * 240) / 390;
  const scene = await svg(`<path d="M0 330Q100 262 210 306T390 284V460H0Z" fill="#bfe3c3"/>${arch}${all.filter((f) => f.arch).map(plant).join("")}<path d="M0 380Q120 340 220 362T390 352V460H0Z" fill="#8fd0a0"/>${all.filter((f) => !f.arch).map(plant).join("")}`, "0 214 390 240", w, h);
  g.fillStyle = "#8fd0a0"; g.fillRect(0, PH - 260, PW, 260);
  if (scene) g.drawImage(scene, 0, PH - 200 - h, w, h);
  g.textAlign = "center"; g.fillStyle = INK;
  const n = inp.text.end.length, col = WIDE / Math.max(1, n);
  inp.text.end.forEach(([num, label], i) => {
    const x = PAD + col * ((inp.text.rtl ? n - 1 - i : i) + 0.5);
    font(g, 130, 800); g.fillText(num, x, 330, col - 20);
    font(g, num ? 46 : 76, num ? 700 : 800); g.fillText(label, x, num ? 400 : 356, col - 20);
  });
  pea(g, "bride", PW / 2 - 110, PH - 60, 250, "love"); pea(g, "groom", PW / 2 + 110, PH - 60, 250, "love", -1);
}

/** Draws every page in turn. `step` hears which one is being drawn; returning false stops the work. */
export async function drawBook(inp: BookIn, step: (n: number, of: number, page?: Blob) => boolean): Promise<{ jpeg: Blob; w: number; h: number }[] | null> {
  const canvas = document.createElement("canvas");
  canvas.width = PW; canvas.height = PH;
  const g = canvas.getContext("2d");
  if (!g) return null;
  await Promise.all([600, 700, 800].map((x) => document.fonts?.load(`${x} 40px ${FONT}`, "أب ab 12"))).catch(() => {});
  g.direction = inp.text.rtl ? "rtl" : "ltr";
  const body = pagesOf(inp.days.map((day) => ({ day, rows: rowsOf(g, day.blocks) })));
  const jobs: (() => Promise<void>)[] = [
    () => front(g, inp),
    ...body.map((page, i) => async () => {
      g.fillStyle = "#fff"; g.fillRect(0, 0, PW, PH);
      for (const p of page) {
        if (p.head) await heading(g, p.head, p.y, inp.text.rtl);
        if (p.row) for (const it of p.row.items) await block(g, it, p.y, p.row.h, inp);
      }
      g.fillStyle = "#8fd0a0"; g.fill(new Path2D(`M0 ${PH - 44}Q${PW * 0.3} ${PH - 78} ${PW * 0.55} ${PH - 54}T${PW} ${PH - 62}V${PH}H0Z`));
      g.fillStyle = INK; g.textAlign = "center"; font(g, 30, 700); g.fillText(String(i + 1), PW / 2, PH - 14);
    }),
    () => back(g, inp),
  ];
  const out: { jpeg: Blob; w: number; h: number }[] = [];
  for (const job of jobs) {
    await job();
    let jpeg: Blob | null = null;
    for (const q of [0.86, 0.74, 0.6]) {
      jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", q));
      if (!jpeg || jpeg.size <= FILE_MAX / jobs.length) break;
    }
    if (!jpeg) return null;
    out.push({ jpeg, w: PW, h: PH });
    if (!step(out.length, jobs.length, jpeg)) return null;
  }
  return out;
}
