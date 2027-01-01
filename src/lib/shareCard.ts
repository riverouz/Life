// A countdown picture to send to family or post as a status: the two of them on their hill
// under the number. Drawn on a canvas so it works offline and needs no server.

import { bigCount } from "./i18n";

export interface ShareCardText {
  big: string;
  label: string;
  date: string;
  rtl: boolean;
}

/** The words on the card, kept apart from the drawing so they can be tested. */
export function shareCardText(left: number, date: string, lang: "en" | "ar"): ShareCardText {
  const ar = lang === "ar";
  if (left > 1)
    return {
      ...(({ big, unit }) => ({ big, label: unit }))(bigCount(left, ar ? "يوم حتى الزفاف" : "days to the wedding", lang)),
      date,
      rtl: ar,
    };
  if (left === 1) return { big: ar ? "غدًا" : "Tomorrow", label: ar ? "الزفاف غدًا" : "is the wedding", date, rtl: ar };
  if (left === 0) return { big: ar ? "اليوم" : "Today", label: ar ? "يوم الزفاف" : "is the wedding day", date, rtl: ar };
  return { big: ar ? "متزوجان" : "Married", label: "", date, rtl: ar };
}

const W = 1080;
const H = 1350;

export async function drawShareCard(text: ShareCardText): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  await document.fonts?.ready;
  const family = fontFor();
  paintSky(ctx, 1130);
  const two = await theTwo();
  if (two) ctx.drawImage(two, W / 2 - 385, 725, 770, 525);
  ctx.textAlign = "center";
  ctx.direction = text.rtl ? "rtl" : "ltr";
  ctx.fillStyle = INK;

  const isNum = /^\d+$/.test(text.big);
  let size = isNum ? 380 : 190;
  do ctx.font = `800 ${size}px ${family}`;
  while (ctx.measureText(text.big).width > W - 160 && (size -= 8) > 60);
  ctx.fillText(text.big, W / 2, isNum ? 440 : 380);
  ctx.font = `800 68px ${family}`;
  ctx.fillText(text.label, W / 2, 540);
  ctx.font = `600 46px ${family}`;
  ctx.fillText(text.date, W / 2, 620);

  return new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));
}

export type ShareResult = "shared" | "saved" | "failed";

export async function shareCountdown(text: ShareCardText): Promise<ShareResult> {
  const blob = await drawShareCard(text);
  return blob ? shareBlob(blob, "countdown.png") : "failed";
}

/** Share a picture where the phone allows it; otherwise save it. Returns what happened. */
export async function shareBlob(blob: Blob, name: string): Promise<ShareResult> {
  // Inside the Android app the web share sheet isn't there, so the app shares it natively.
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> };
  }).Capacitor;
  if (cap?.isNativePlatform?.()) {
    const plugin = cap.isPluginAvailable?.("LifeWidget") ? (cap.Plugins?.LifeWidget as { shareImage?: (d: { base64: string }) => Promise<void> }) : null;
    if (!plugin?.shareImage) return "failed";
    try {
      await plugin.shareImage({ base64: await toBase64(blob) });
      return "shared";
    } catch {
      return "failed";
    }
  }
  const file = new File([blob], name, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body?.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "saved";
}

function fontFor(): string {
  return '"Baloo Bhaijaan 2 Variable", sans-serif';
}

const INK = "#1b2445";

/** Daytime sky and two hills, as on the home screen. `ground` is where the front hill starts. */
function paintSky(ctx: CanvasRenderingContext2D, ground: number) {
  ctx.fillStyle = "#d8ecfb";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.arc(W - 190, 190, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#bfe3c3";
  ctx.fill(new Path2D(`M0 ${ground - 60}Q${W * 0.28} ${ground - 260} ${W * 0.56} ${ground - 130}T${W} ${ground - 200}V${H}H0Z`));
  ctx.fillStyle = "#8fd0a0";
  ctx.fill(new Path2D(`M0 ${ground + 40}Q${W * 0.32} ${ground - 70} ${W * 0.58} ${ground - 10}T${W} ${ground - 40}V${H}H0Z`));
}

/** The two of them, or nothing if the picture can't be read right now. */
function theTwo(): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = "/icons/two.svg";
  });
}

export interface ReportCard {
  title: string;
  sub: string;
  rows: [emoji: string, label: string, value: string][];
  line: string;
  rtl: boolean;
}

/** The week in numbers, for whoever is cheering you on. */
export async function drawReportCard(r: ReportCard): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  await document.fonts?.ready;
  const family = fontFor();
  paintSky(ctx, 1240);
  const two = await theTwo();
  if (two) ctx.drawImage(two, W / 2 - 205, 52, 410, 280);
  ctx.direction = r.rtl ? "rtl" : "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `800 76px ${family}`;
  ctx.fillText(r.title, W / 2, 415, W - 160);
  ctx.font = `600 40px ${family}`;
  ctx.fillText(r.sub, W / 2, 475, W - 160);

  const top = 572;
  const rowH = Math.min(118, 620 / Math.max(1, r.rows.length));
  const labelMaxW = Math.round((W - 248) * 0.6);
  const valueMaxW = Math.round((W - 248) * 0.36);
  r.rows.forEach(([, label, value], i) => {
    const y = top + i * rowH;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(80, y - 62, W - 160, rowH - 14, 40);
    else ctx.rect(80, y - 62, W - 160, rowH - 14);
    ctx.fill();
    const mid = y - 62 + (rowH - 14) / 2 + 15;
    ctx.textAlign = r.rtl ? "right" : "left";
    ctx.fillStyle = INK;
    ctx.font = `600 42px ${family}`;
    ctx.fillText(label, r.rtl ? W - 124 : 124, mid, labelMaxW);
    ctx.textAlign = r.rtl ? "left" : "right";
    ctx.font = `800 46px ${family}`;
    ctx.fillText(value, r.rtl ? 124 : W - 124, mid, valueMaxW);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `700 42px ${family}`;
  ctx.fillText(r.line, W / 2, H - 56, W - 160);
  return new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(",")[1] ?? "");
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });
}
