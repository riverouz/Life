// A countdown picture to send to family or post as a status: night sky, gold number,
// the falcon. Drawn on a canvas so it works offline and needs no server.

export interface ShareCardText {
  big: string;
  label: string;
  date: string;
  line: string;
  rtl: boolean;
}

/** The words on the card, kept apart from the drawing so they can be tested. */
export function shareCardText(left: number, date: string, lang: "en" | "ar", falcon: string): ShareCardText {
  const ar = lang === "ar";
  const name = falcon.trim() || (ar ? "بسبس" : "Bisbis");
  if (left > 1)
    return {
      big: String(left),
      label: ar ? (left >= 3 && left <= 10 ? "أيام حتى الزفاف" : "يومًا حتى الزفاف") : "days to the wedding",
      date,
      line: ar ? `${name} يعدّ الأيام معي 🐱` : `${name} is counting with me 🐱`,
      rtl: ar,
    };
  if (left === 1) return { big: ar ? "غدًا" : "Tomorrow", label: ar ? "الزفاف غدًا" : "is the wedding", date, line: "💍", rtl: ar };
  if (left === 0) return { big: ar ? "اليوم" : "Today", label: ar ? "يوم الزفاف" : "is the wedding day", date, line: "💍", rtl: ar };
  return { big: "💍", label: ar ? "متزوجان" : "Married", date, line: "", rtl: ar };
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
  const family = fontFor(text.rtl);
  paintSky(ctx, W, H);
  ctx.textAlign = "center";
  ctx.direction = text.rtl ? "rtl" : "ltr";
  ctx.font = `120px ${family}`;
  ctx.fillText("🐱", W / 2, 260);

  // The number, in gold.
  const isNum = /^\d+$/.test(text.big);
  const size = isNum ? (text.big.length > 2 ? 330 : 400) : 170;
  ctx.font = `800 ${size}px ${family}`;
  const gold = ctx.createLinearGradient(0, H * 0.3, 0, H * 0.58);
  gold.addColorStop(0, "#fff1c4");
  gold.addColorStop(0.5, "#f3c25a");
  gold.addColorStop(1, "#c98a1e");
  ctx.fillStyle = gold;
  ctx.shadowColor = "rgba(243,194,90,0.55)";
  ctx.shadowBlur = 60;
  ctx.fillText(text.big, W / 2, isNum ? H * 0.56 : H * 0.5);
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#f8f4ea";
  ctx.font = `700 64px ${family}`;
  ctx.fillText(text.label, W / 2, H * 0.66);

  ctx.fillStyle = "rgba(255,233,184,0.85)";
  ctx.font = `500 44px ${family}`;
  ctx.fillText(text.date, W / 2, H * 0.73);

  if (text.line) {
    ctx.fillStyle = "rgba(248,244,234,0.75)";
    ctx.font = `600 42px ${family}`;
    ctx.fillText(text.line, W / 2, H * 0.86);
  }

  frame(ctx, W, H);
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
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "saved";
}

function fontFor(rtl: boolean): string {
  return rtl ? '"Readex Pro Variable", "Plus Jakarta Sans Variable", sans-serif' : '"Plus Jakarta Sans Variable", "Readex Pro Variable", sans-serif';
}

/** Night sky with a gold glow and stars, the same on every card. */
function paintSky(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const sky = ctx.createLinearGradient(0, 0, W, H);
  sky.addColorStop(0, "#2a1f63");
  sky.addColorStop(0.55, "#0b0a1f");
  sky.addColorStop(1, "#0e4f5c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // A soft gold glow behind the number.
  const glow = ctx.createRadialGradient(W / 2, H * 0.44, 20, W / 2, H * 0.44, 520);
  glow.addColorStop(0, "rgba(243,194,90,0.28)");
  glow.addColorStop(1, "rgba(243,194,90,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Stars, placed the same way every time.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.25 + rand() * 0.6;
    ctx.fillStyle = "#fff8e6";
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H * 0.8, 1 + rand() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function frame(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.strokeStyle = "rgba(255,227,155,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect?.(40, 40, W - 80, H - 80, 48);
  ctx.stroke();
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
  const family = fontFor(r.rtl);
  paintSky(ctx, W, H);
  ctx.direction = r.rtl ? "rtl" : "ltr";
  ctx.textAlign = "center";
  ctx.font = `96px ${family}`;
  ctx.fillText("🐱", W / 2, 210);
  ctx.fillStyle = "#f3c25a";
  ctx.font = `800 72px ${family}`;
  ctx.fillText(r.title, W / 2, 320);
  ctx.fillStyle = "rgba(255,233,184,0.85)";
  ctx.font = `500 40px ${family}`;
  ctx.fillText(r.sub, W / 2, 385);

  const top = 470;
  const rowH = 118;
  const left = 110;
  const right = W - 110;
  r.rows.forEach(([emoji, label, value], i) => {
    const y = top + i * rowH;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath();
    ctx.roundRect?.(80, y - 62, W - 160, 96, 28);
    ctx.fill();
    ctx.textAlign = r.rtl ? "right" : "left";
    ctx.fillStyle = "#f8f4ea";
    ctx.font = `600 42px ${family}`;
    ctx.fillText(`${emoji}  ${label}`, r.rtl ? right : left, y);
    ctx.textAlign = r.rtl ? "left" : "right";
    ctx.fillStyle = "#ffe39b";
    ctx.font = `800 44px ${family}`;
    ctx.fillText(value, r.rtl ? left : right, y);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(248,244,234,0.75)";
  ctx.font = `600 40px ${family}`;
  ctx.fillText(r.line, W / 2, H - 120);
  frame(ctx, W, H);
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
