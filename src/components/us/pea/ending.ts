import type { Role } from "@/lib/duo/types";
import { INK, type P2 } from "./draw";
import { confetti, hearts, type Pea } from "./pea";
import { Duet, type Moment } from "./shows";

/**
 * After a game. The winner takes the middle and dances; the loser stands aside with a small cloud of
 * their own, turned away. Now and then the winner comes over to make up, and a tap on the loser does it at once.
 * When they played together, both dance or both sulk.
 */
export class Ending extends Duet {
  /** Who won; null for a level game, or one they played together. */
  won: Role | null = null;
  /** Played together: true when it worked. */
  both: boolean | null = null;
  private cloud = 0;
  private forgiven = 0;
  private started = false;

  private get star() { return this.won ? this.pea(this.won) : null; }
  private get sulker() { return this.won ? this.other(this.pea(this.won)) : null; }
  protected homeOf(p: Pea): number {
    if (!this.won) return super.homeOf(p);
    return this.mid + (p === this.star ? -p.flip * 46 : -p.flip * 134);
  }
  start(): void {
    if (this.started) return;
    this.started = true;
    const w = this.star, l = this.sulker;
    if (w && l) {
      w.size = 1.85; l.size = 1.12;
      this.play([
        [0, () => { w.feel("laugh", 4, false); w.do("party", "dance", "dance"); l.feel("shock", 0.6); }],
        [0.7, () => { l.feel("cry", 1.6, false); l.do("sigh"); }],
        [2.4, () => { l.feel("grumpy", 1e6); this.cloud = 0.01; }],
        [6, () => {}],
      ]);
    } else if (this.both === false) {
      this.play([[0, () => { for (const p of [this.L, this.R]) { p.feel("sad", 1e6); } }], [1.4, () => { this.L.see(this.R.top(), 1.6); this.R.see(this.L.top(), 1.6); }], [3.4, () => this.skit("five")], [3.5, () => {}]]);
    } else {
      this.play([[0, () => { for (const p of [this.L, this.R]) { p.do("cheer", "dance"); p.feel("laugh", 4, false); } confetti(this.air, [this.mid, this.ground - 150], 40); }], [5, () => this.skit("hug")], [5.1, () => {}]]);
    }
  }
  /** The winner comes over, and the loser can't stay cross for long. */
  makeUp(): void {
    const w = this.star, l = this.sulker;
    if (!w || !l || this.forgiven > this.t) return;
    this.forgiven = this.t + 9;
    this.play([
      [0, () => { this.near = "close"; w.see(l.top(), 1.4); w.go(l.pose.x + (w === this.L ? -132 : 132), 190); }],
      [0.6, () => { w.do("push"); l.do("shake"); }],
      [1.5, () => { w.feel("kiss", 1.1, false); w.base = { roll: 0.24, fx: 6 }; }],
      [1.9, () => { hearts(this.air, l.top(), 6); this.cloud = Math.min(this.cloud, 0.99); l.feel("shock", 0.5, false); l.base = {}; }],
      [2.4, () => { w.base = {}; l.feel("love", 2.6, false); l.do("shy"); }],
      [4.6, () => { this.part(); w.feel("laugh", 1.5, false); w.do("dance"); }],
      [8, () => { l.feel("grumpy", 1e6); }],
      [8.4, () => {}],
    ]);
  }
  skit(name?: string): void {
    const w = this.star, l = this.sulker;
    if (!w || !l) return super.skit(name ?? (this.both === false ? ["glance", "whisper"] : ["dance", "five", "hug", "hops"])[Math.floor(Math.random() * (this.both === false ? 2 : 4))]);
    const pick = Math.random();
    if (pick < 0.3) return this.makeUp();
    if (pick < 0.65) return this.play([[0, () => { w.do("dance"); w.feel("laugh", 3, false); }], [1.2, () => l.do("tap")], [2, () => l.see(w.top(), 0.8)], [2.9, () => l.do("stomp")], [4, () => {}]]);
    this.play([[0, () => { w.feel("strong", 2); }], [0.8, () => l.see(w.top(), 1)], [1.7, () => l.do("sigh")], [3.4, () => {}]]);
  }
  moment(m: Moment, who?: Role): void { if (m === "poke" || m === "here") super.moment(m, who); }
  touch(x: number, y: number) {
    const got = super.touch(x, y);
    if (got && got.role === this.sulker?.role && got.kind === "poke") this.makeUp();
    return got;
  }
  step(dt: number, idle: number): void {
    const l = this.sulker;
    if (l) {
      const sulks = l.now === "grumpy" || l.now === "sad";
      this.cloud = Math.max(0, Math.min(1, this.cloud + (sulks ? dt * 2.2 : -dt * 3)));
      // Turned away from the winner while it's cross, facing them again once it isn't.
      if (!this.near && !l.walking) l.base = sulks ? { roll: -0.1, fx: -9, gx: -3 } : {};
    }
    // Only one of them stands in the middle.
    super.step(dt, Math.min(idle, 60));
  }
  draw(g: CanvasRenderingContext2D): void {
    super.draw(g);
    const l = this.sulker;
    if (!l || this.cloud <= 0) return;
    const k = this.cloud, [x, y]: P2 = l.spot(0, -186), bob = Math.sin(this.t * 1.7) * 3;
    g.save();
    g.translate(x, y + bob); g.scale(k * 0.95, k * 0.95);
    // Three slow drops, then the cloud over them.
    g.strokeStyle = "#7cc3f7"; g.lineWidth = 5; g.lineCap = "round";
    for (let i = 0; i < 3; i++) { const u = (this.t * 1.1 + i / 3) % 1; g.globalAlpha = Math.min(1, (1 - u) * 2) * k; g.beginPath(); g.moveTo(-20 + i * 20, 20 + u * 26); g.lineTo(-22 + i * 20, 29 + u * 26); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = "#8f9bbd";
    g.beginPath(); g.arc(-24, 4, 17, 0, 7); g.arc(0, -8, 23, 0, 7); g.arc(25, 3, 18, 0, 7); g.rect(-24, 2, 50, 19); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-13, -5); g.lineTo(-5, -2); g.moveTo(15, -5); g.lineTo(7, -2); g.moveTo(-5, 11); g.quadraticCurveTo(1, 5, 7, 11); g.stroke();
    g.restore();
  }
}
