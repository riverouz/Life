import type { Guest } from "@/lib/duo/build";
import { drawBits, INK, type P2 } from "./draw";
import { confetti, drift, type Air } from "./pea";
import type { Show } from "./stage";

/** The guests: the same simple shape as the two of them, far away and in colours of their own. */
type Look = { body: string; shade: string; size: number; wear: "tuft" | "scarf" | "grey" | "bow" | "glasses" | "flat" | "flower" | "bun" | "tie" | "balloon" };
const LOOKS: readonly Look[] = [
  { body: "#ff8a6b", shade: "#e0694a", size: 0.225, wear: "flower" },
  { body: "#7a6cf0", shade: "#5c4fd0", size: 0.235, wear: "glasses" },
  { body: "#b48ade", shade: "#956bc2", size: 0.215, wear: "scarf" },
  { body: "#2fa596", shade: "#1f8376", size: 0.23, wear: "grey" },
  { body: "#ff9fb8", shade: "#ea7d9a", size: 0.165, wear: "bow" },
  { body: "#ff8a6b", shade: "#e0694a", size: 0.17, wear: "balloon" },
  { body: "#d8584a", shade: "#b84135", size: 0.225, wear: "bun" },
  { body: "#5a6b9c", shade: "#43527f", size: 0.24, wear: "tie" },
  { body: "#ffd1c2", shade: "#f2ae98", size: 0.22, wear: "tuft" },
  { body: "#2fa596", shade: "#1f8376", size: 0.23, wear: "flat" },
];
const paths = new Map<string, Path2D>();
const P = (d: string) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
const BODY = "M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z";
const SHADE = "M-46-54C-45-22-30-10 0-10S45-22 46-54C38-30 24-24 0-24S-38-30-46-54Z";

type Seated = Guest & { t: number; y0: number; v: number; hop: number; blink: number; cheer: number; came: number };

export class Crowd implements Show {
  private list: Seated[] = [];
  private air: Air = [];
  private t = 0;
  private rain = 0;
  /** The day itself: nobody sits still. */
  party = false;
  constructor(readonly box: Show["box"]) {}
  /** Who has arrived, and who only just did: those come in one after another. */
  set(guests: readonly Guest[], fresh: (at: number) => boolean, party: boolean): void {
    this.party = party;
    let n = 0;
    this.list = guests.map((g) => this.list.find((x) => x.who === g.who) ?? { ...g, t: g.who * 1.7, y0: 0, v: 0, hop: 2 + g.who * 0.9, blink: 1 + g.who * 0.6, cheer: 0, came: fresh(g.at) ? -0.6 - n++ * 0.14 : 1 });
  }
  get busy() { return this.list.some((g) => g.cheer > 0 || g.came < 1 || g.y0 < 0) || this.air.length > 0; }
  attend(): void {}
  tapped([x, y]: P2): void {
    const g = this.list.filter((q) => Math.abs(q.x - x) < 13 && y < q.y + 4 && y > q.y - 40).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (g) { g.v = -95; g.cheer = Math.max(g.cheer, 0.9); }
  }
  /** Something good happened to the two of them. */
  cheer(secs = 1.6): void { this.list.forEach((g, i) => { g.cheer = secs + (i % 3) * 0.12; if (g.y0 === 0) g.v = -60 - (i % 4) * 12; }); }
  step(dt: number): void {
    this.t += dt;
    for (const g of this.list) {
      g.t += dt; g.came = Math.min(1, g.came + dt * 2.6); g.cheer = Math.max(0, g.cheer - dt);
      if (g.v || g.y0 < 0) { g.v += 520 * dt; g.y0 += g.v * dt; if (g.y0 >= 0) { g.y0 = 0; g.v = 0; if (g.cheer > 0.2) g.v = -58; } }
      if ((g.blink -= dt) < -0.11) g.blink = 1.8 + ((g.who * 7 + this.t) % 3);
      if ((g.hop -= dt) < 0) { g.hop = this.party ? 0.9 + ((g.who * 3.1) % 1.4) : 7 + ((g.who * 5.3) % 9); if (this.party) g.cheer = 0.9; g.v = this.party ? -70 : -38; }
    }
    if (this.party && (this.rain -= dt) < 0) { this.rain = 1.5; confetti(this.air, [40 + ((this.t * 97) % 310), 226], 10); }
    drift(this.air, dt);
  }
  draw(g: CanvasRenderingContext2D): void {
    for (const back of [true, false]) for (const q of this.list) if (back === [0, 1, 4, 5, 8, 9].includes(q.who)) this.one(g, q);
    drawBits(g, this.air);
  }
  private one(g: CanvasRenderingContext2D, q: Seated): void {
    if (q.came <= 0) return;
    const l = LOOKS[q.who], k = l.size, b = Math.sin(q.t * 2.3) * 0.03, up = q.came < 1 ? Math.sin(q.came * 2.2) * 1.24 : 1, face = q.right ? -1 : 1;
    const wide = 1 / Math.sqrt(1 + b), arms = Math.min(1, q.cheer * 4);
    g.save();
    g.translate(q.x, q.y - 7 + q.y0);
    g.rotate(face * 0.03 + Math.sin(q.t * 0.8) * 0.03 + (q.cheer > 0 ? Math.sin(q.t * 14) * 0.07 : 0));
    g.scale(face * k * wide * up, k * (1 + b) * up);
    g.lineCap = "round"; g.lineJoin = "round";
    if (l.wear === "balloon") {
      g.strokeStyle = "#8b96b3"; g.lineWidth = 5; g.beginPath(); g.moveTo(-34, -58); g.quadraticCurveTo(-62, -110, -52, -168); g.stroke();
      g.fillStyle = "#ff5d4d"; g.beginPath(); g.ellipse(-52 + Math.sin(q.t) * 4, -196, 25, 30, 0, 0, 7); g.fill();
    }
    if (arms > 0) {
      g.strokeStyle = l.shade; g.lineWidth = 15;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 34, -62); g.lineTo(s * (34 + 28 * arms), -62 - 62 * arms + Math.sin(q.t * 18 + s) * 7); g.stroke(); }
    }
    if (l.wear === "bun") { g.fillStyle = INK; g.beginPath(); g.arc(-10, -136, 17, 0, 7); g.fill(); }
    if (l.wear === "tuft") { g.fillStyle = l.shade; g.fill(P("M-4-124q-14-22 4-32 12 12 6 32ZM4-124q16-20 28-10-4 14-28 14Z")); }
    g.fillStyle = l.body; g.fill(P(BODY));
    g.fillStyle = l.shade; g.fill(P(SHADE));
    // The face is turned towards the arch.
    const X = 11, shut = q.blink < 0 || q.cheer > 0.15;
    if (l.wear === "scarf") { g.fillStyle = "#fff4e6"; g.fill(P("M-44-66C-46-108-30-134 0-134S47-106 45-62C40-52 34-50 28-52 40-78 34-108 10-108S-22-80-10-52C-24-48-38-52-44-66Z")); }
    if (l.wear === "grey") { g.fillStyle = "#f3efe8"; g.fill(P("M-45-84C-44-114-26-132 0-132 12-132 22-128 30-120 10-122-22-116-28-84-32-76-44-74-45-84Z")); }
    if (l.wear === "flat") { g.fillStyle = INK; g.fill(P("M-40-94C-38-118-22-132 0-132S38-118 41-96C24-108-14-112-40-94Z")); }
    g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 8;
    for (const x of [X - 15, X + 16]) {
      g.beginPath();
      if (shut) { g.moveTo(x - 7, -84); g.quadraticCurveTo(x, -94, x + 7, -84); g.stroke(); }
      else { g.arc(x, -87, 6.5, 0, 7); g.fill(); }
    }
    if (l.wear === "glasses") { g.lineWidth = 5; for (const x of [X - 16, X + 17]) { g.beginPath(); g.arc(x, -87, 14, 0, 7); g.stroke(); } }
    g.lineWidth = 7; g.beginPath();
    if (q.cheer > 0) { g.fill(P(`M${X - 11}-72h24q-2 18-12 18t-12-18Z`)); }
    else if (l.wear === "grey") { g.fillStyle = "#f3efe8"; g.beginPath(); g.ellipse(X - 7, -67, 12, 6, -0.25, 0, 7); g.ellipse(X + 9, -67, 12, 6, 0.25, 0, 7); g.fill(); }
    else { g.moveTo(X - 8, -69); g.quadraticCurveTo(X, -60, X + 8, -69); g.stroke(); }
    g.fillStyle = "#ff5d4d";
    if (l.wear === "bow") { g.fill(P("M-8-132l-26-16v30ZM-8-132l26-16v30Z")); g.beginPath(); g.arc(-8, -132, 7, 0, 7); g.fill(); }
    if (l.wear === "tie") g.fill(P("M12-44l-20-11v22ZM12-44l20-11v22Z"));
    if (l.wear === "flower") { g.fillStyle = "#fff"; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-22 + Math.cos(i * 1.257) * 11, -122 + Math.sin(i * 1.257) * 11, 9, 0, 7); g.fill(); } g.fillStyle = "#ffc531"; g.beginPath(); g.arc(-22, -122, 7, 0, 7); g.fill(); }
    g.restore();
  }
}

