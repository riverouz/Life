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
  const name = falcon.trim() || (ar ? "صقر" : "Saqr");
  if (left > 1)
    return {
      big: String(left),
      label: ar ? "يوم للعرس" : "days to the wedding",
      date,
      line: ar ? `${name} يعد وياي 🦅` : `${name} is counting with me 🦅`,
      rtl: ar,
    };
  if (left === 1) return { big: ar ? "باجر" : "Tomorrow", label: ar ? "العرس باجر" : "is the wedding", date, line: "💍", rtl: ar };
  if (left === 0) return { big: ar ? "اليوم" : "Today", label: ar ? "يوم العرس" : "is the wedding day", date, line: "💍", rtl: ar };
  return { big: "💍", label: ar ? "متزوج" : "Married", date, line: "", rtl: ar };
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
  const family = text.rtl ? '"Readex Pro Variable", "Plus Jakarta Sans Variable", sans-serif' : '"Plus Jakarta Sans Variable", "Readex Pro Variable", sans-serif';

  // Night sky.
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

  ctx.textAlign = "center";
  ctx.direction = text.rtl ? "rtl" : "ltr";

  ctx.font = `120px ${family}`;
  ctx.fillText("🦅", W / 2, 260);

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

  // A thin gold frame.
  ctx.strokeStyle = "rgba(255,227,155,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect?.(40, 40, W - 80, H - 80, 48);
  ctx.stroke();

  return new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));
}

/** Share the picture where the phone allows it; otherwise save it. Returns what happened. */
export async function shareCountdown(text: ShareCardText): Promise<"shared" | "saved" | "failed"> {
  const blob = await drawShareCard(text);
  if (!blob) return "failed";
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
  const file = new File([blob], "countdown.png", { type: "image/png" });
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
  a.download = "countdown.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "saved";
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(",")[1] ?? "");
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });
}
