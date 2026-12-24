import type { Role } from "@/lib/duo/types";
import { type P2 } from "./draw";
import { clapLines, confetti, hearts, type Pea } from "./pea";
import { Duet, type Moment } from "./shows";

/**
 * The two on Home. While both phones are open they stand hand in hand; with only one of them here
 * they keep a step apart and wait. Hands that go up, high fives and hugs come from the two phones.
 */
export class Meet extends Duet {
  /** Whose phone this is. */
  me: Role = "groom";
  private here = false;
  private hug = false;
  private up: Record<Role, boolean> = { bride: false, groom: false };
  private beat = 0;

  protected homeOf(p: Pea): number { return this.rope ? super.homeOf(p) : this.mid - p.flip * (this.here ? 54 : 74); }
  private get asleep() { return this.mood.asleep.some(Boolean); }

  /** The other one opened Life, or closed it. */
  setHere(on: boolean, first = false): void {
    if (on === this.here) return;
    this.here = on;
    const them = this.other(this.pea(this.me)), me = this.pea(this.me);
    if (this.rope || this.asleep) return;
    this.wakeAll();
    if (on) {
      this.play([
        ...(first ? [] : [[0, () => { me.see(them.top(), 1); them.see(me.top(), 1); me.do("gasp"); them.do("gasp"); }] as [number, () => void]]),
        [first ? 0 : 0.35, () => { for (const p of [me, them]) p.feel("laugh", 1.6, false); this.near = "close"; this.come(46, 260); }],
        [first ? 0.4 : 0.8, () => { this.near = "hug"; for (const p of [me, them]) { p.base = { roll: 0.12, fx: 3 }; p.bump(0.5); } hearts(this.air, this.over(), 5); }],
        [first ? 1.5 : 2, () => this.part()],
        [first ? 1.8 : 2.4, () => {}],
      ]);
    } else this.play([[0, () => { this.part(); them.do("wave"); }], [0.4, () => { me.see(them.top(), 1.6); me.do("wave"); }], [2, () => {}]]);
  }
  setHands(mine: boolean, theirs: boolean): void {
    const them = this.other(this.pea(this.me)).role;
    for (const [role, on] of [[this.me, mine], [them, theirs]] as const) {
      if (this.up[role] === on) continue;
      this.up[role] = on;
      const p = this.pea(role);
      if (on) { this.stop(); this.wakeAll(); p.do("hop"); this.other(p).see(p.top(), 2.4); this.other(p).feel("look", 1.2, false); }
      else if (!this.script) p.base = {};
    }
  }
  setHug(on: boolean): void {
    if (on === this.hug) return;
    this.hug = on;
    if (this.rope) return;
    if (on) {
      this.wakeAll();
      this.play([[0, () => { this.near = "close"; this.come(46, 260); }], [0.22, () => { this.near = "hug"; this.beat = 0; for (const p of [this.L, this.R]) p.feel("happy", 30, false); }], [0.3, () => {}]]);
    } else { for (const p of [this.L, this.R]) { p.feel("laugh", 1.2, false); } this.script = null; this.part(); }
  }
  /** Their hands meet. The more in a row, the bigger. */
  clap(n: number): void {
    if (this.rope) return;
    this.wakeAll();
    this.up = { bride: false, groom: false };
    const { L, R } = this, at: P2 = [this.mid, this.ground - 122 * L.size];
    this.near = "close";
    this.play([
      [0, () => { this.come(54, 420); for (const p of [L, R]) p.base = { bout: 1, bx: 24, by: -110, roll: -0.08 }; }],
      [0.13, () => { for (const p of [L, R]) p.base = { bout: 1, bx: 57, by: -118, roll: 0.06 }; }],
      [0.22, () => { for (let i = 0; i < Math.min(3, n); i++) clapLines(this.air, at); L.bump(-0.9); R.bump(-0.9); for (const p of [L, R]) p.feel(n > 2 ? "love" : "laugh", 1.4, false); if (n > 1) confetti(this.air, at, Math.min(44, 10 + n * 6)); }],
      [0.42, () => { for (const p of [L, R]) { p.base = {}; if (n > 2) p.do("cheer"); } this.part(); }],
      [0.9, () => {}],
    ]);
  }

  private over(): P2 { return [this.mid, this.ground - 142 * this.L.size]; }
  private wakeAll() { for (const p of [this.L, this.R]) if (p.face !== "sleep") p.wakeUp(); this.stop(); }
  private stop() { this.script = null; if (this.near === "hands") { this.near = null; for (const p of [this.L, this.R]) p.base = {}; } }

  play(steps: [number, () => void][]): void { if (this.near === "hands") { this.near = null; for (const p of [this.L, this.R]) p.base = {}; } super.play(steps); }
  skit(name?: string): void {
    if (name) return super.skit(name);
    if (this.hug || this.up.bride || this.up.groom) return;
    // What takes two waits until there are two.
    const pool = this.here ? ["glance", "five", "dance", "hops", "whisper", "kiss", "hug", "show", "selfie", "copy", "tickle", "twist"] : this.mood.quiet ? ["miss", "bored", "hello", "miss"] : ["miss", "show", "hello", "dance", "hops", "glance", "copy", "twist"];
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick === this.lastSkit) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    this.lastSkit = pick;
    if (pick !== "miss") return super.skit(pick);
    const me = this.pea(this.me);
    this.play([
      [0, () => { me.see([me.pose.x - me.flip * 150, this.ground - 190], 2.4); }],
      [0.7, () => me.do("sigh")],
      [1.9, () => { hearts(this.air, me.top(), 1); me.feel("happy", 1.4, false); }],
      [3.4, () => {}],
    ]);
  }
  moment(m: Moment, who?: Role): void {
    if (m === "here") return; // setHere says it better
    if (this.hug) return;
    super.moment(m, who);
  }
  get busy() { return super.busy || this.hug || this.up.bride || this.up.groom; }
  step(dt: number, idle: number): void {
    super.step(dt, this.here ? Math.min(idle, 60) : idle);
    if (this.rope) return;
    const { L, R, t } = this;
    if (this.hug && !this.script) {
      // One beat every 0.8 seconds, the same as the buzz in the hand.
      const u = (t % 0.8) / 0.8, k = Math.max(0, 1 - Math.abs(u - 0.12) * 9);
      this.near = "hug";
      for (const p of [L, R]) p.base = { roll: 0.12 + k * 0.03, fx: 3, squash: k * 0.06 };
      if ((this.beat -= dt) < 0) { this.beat = 0.55; hearts(this.air, this.over(), 2); }
    } else if (!this.script && !this.hug) {
      const hands = this.up.bride || this.up.groom;
      for (const p of [L, R]) if (this.up[p.role]) p.base = { bout: 1, bx: 30 + Math.sin(t * 9) * 3, by: -118 + Math.sin(t * 9) * 4, roll: -0.05 };
      // At rest together: hand in hand.
      if (this.here && !hands && !this.near && !this.asleep && !L.walking && !R.walking && !L.touched && !R.touched) this.near = "hands";
      if ((!this.here || this.asleep) && this.near === "hands") this.part();
    }
  }
}
