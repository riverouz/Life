import { drawBits, drawPea, drawRope, SKIN, type P2 } from "./draw";
import { clapLines, confetti, drift, dust, hearts, Pea, type Air, type Face, type MoveName } from "./pea";
import type { Show } from "./stage";
import type { Role } from "@/lib/duo/types";

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** One of them alone: a portrait, a sticker, a seat at a game. */
export class Solo implements Show {
  pea: Pea;
  air: Air = [];
  constructor(role: Role, face: Face, look: number, bust: boolean, readonly box: Show["box"], readonly own = false) { this.pea = new Pea(role, { face, look, legs: !bust, air: this.air, moody: !bust }); this.pea.idles = !bust; }
  get busy() { return this.pea.busy || this.air.some((b) => b.kind === "paper"); }
  attend(at: P2, secs: number) { if (this.pea.now !== "sleep") this.pea.see(at, secs); }
  /** The button it stands on was pressed. */
  tapped(at: P2) { if (this.own || !this.pea.hit(at[0], at[1])) return; this.pea.press(at[0], at[1]); setTimeout(() => this.pea.release(), 90); }
  step(dt: number) { this.pea.step(dt); drift(this.air, dt); }
  draw(g: CanvasRenderingContext2D) { drawPea(g, this.pea); drawBits(g, this.air); }
}

export type Moment = "message" | "photo" | "here" | "typing" | "plate" | "open" | "goal" | "poke" | "win" | "lose" | "game" | "hello" | "answer" | "party";
type Step = [number, () => void];
export type Rope = { pull: number; run: boolean };
/** Where the two stand in the picture, and how they hold the rope when there is one. */
export type Place = { mid: number; ground: number; apart: number; size?: number; rope?: { at: number; slide: number; flag: number; lean: number; reach: number } };
const HOLD = { at: 107, slide: 22, flag: 62, lean: 11, reach: 36 };

/** The two of them in one place, aware of each other. `L` stands on the left of the screen. */
export class Duet implements Show {
  L: Pea; R: Pea;
  air: Air = [];
  rope: Rope | null = null;
  mood: { quiet: boolean; close: boolean; asleep: [boolean, boolean] } = { quiet: false, close: false, asleep: [false, false] };
  protected script: { t: number; at: number; steps: Step[] } | null = null;
  protected next = rnd(2.6, 4.4);
  protected near: "hug" | "hands" | "close" | null = null;
  private flag = { x: 0, v: 0, turn: 0 };
  private pullNow = 0;
  private heave = { t: 1.2, k: 0 };
  protected t = 0;
  private dozing = false;
  protected lastSkit = "";
  readonly mid: number; readonly ground: number; readonly apart: number;
  private hold: NonNullable<Place["rope"]>;
  constructor(left: Role, right: Role, readonly box: Show["box"], at: Place, faces: [Face, Face] = ["calm", "calm"]) {
    const { mid, ground, apart } = at;
    this.mid = mid; this.ground = ground; this.apart = apart; this.hold = at.rope ?? HOLD;
    this.L = new Pea(left, { look: 3, air: this.air, x: mid - apart, y: ground, face: faces[0], moody: true, size: at.size });
    this.R = new Pea(right, { look: 3, air: this.air, x: mid + apart, y: ground, flip: -1, face: faces[1], moody: true, size: at.size });
  }
  pea(role: Role) { return this.L.role === role ? this.L : this.R; }
  /** Where each of them stands when nothing is going on. */
  protected homeOf(p: Pea) { return this.mid - p.flip * this.apart; }
  other(p: Pea) { return p === this.L ? this.R : this.L; }
  get busy() { return this.L.busy || this.R.busy || !!this.script || (!!this.rope && (this.rope.run || Math.abs(this.heave.k) > 0.3)) || this.air.some((b) => b.kind === "paper"); }
  attend(at: P2, secs: number) { this.lift(); for (const p of [this.L, this.R]) if (p.now !== "sleep" && !this.near) p.see(at, secs); }
  private lift() {
    if (!this.dozing) return;
    this.dozing = false;
    for (const p of [this.L, this.R]) { p.base = {}; p.wakeUp(); if (p.now !== "sleep") p.do("gasp"); }
  }
  setRope(r: Rope | null) {
    if (r && !this.rope) {
      const { at, slide, flag, lean } = this.hold;
      this.script = null; this.part(); this.pullNow = r.pull; this.flag.x = r.pull * flag;
      for (const p of [this.L, this.R]) { p.pose.x = this.mid - p.flip * at + r.pull * slide; p.pose.lean = (-lean * Math.PI) / 180; p.arms = "pull"; }
    }
    if (!r && this.rope) for (const p of [this.L, this.R]) p.base = {};
    for (const p of [this.L, this.R]) p.pulling = !!r;
    this.rope = r;
  }
  play(steps: Step[]) { this.script = { t: 0, at: 0, steps }; }

  // ------------------------------------------------------- what they do together
  protected pair(): [Pea, Pea] { return Math.random() < 0.5 ? [this.L, this.R] : [this.R, this.L]; }
  /** Both walk to the middle. From far apart they hurry, so they're there before the arms go out. */
  protected come(x: number, pace = 150) { const d = x * this.L.size, quick = (p: Pea, to: number) => p.go(to, Math.max(pace, Math.abs(p.pose.x - to) / 0.42)); quick(this.L, this.mid - d); quick(this.R, this.mid + d); }
  protected part() { this.near = null; for (const p of [this.L, this.R]) { p.base = {}; if (!this.rope) p.go(this.homeOf(p), 150); } }
  private skits: Record<string, () => void> = {
    glance: () => { const [a, b] = this.pair(); this.play([[0, () => a.see(b.top(), 2.2)], [0.45, () => b.see(a.top(), 1.6)], [0.9, () => { a.feel("happy", 1.4, false); b.do("shy"); }], [2.6, () => {}]]); },
    hands: () => this.play([[0, () => { this.come(52); }], [0.3, () => { this.near = "hands"; }], [0.7, () => { this.L.feel("happy", 1.6, false); this.R.feel("happy", 1.6, false); }], [3, () => this.part()], [3.4, () => {}]]),
    five: () => { const { L, R } = this; this.play([[0, () => { L.see(R.top(), 1); R.see(L.top(), 1); this.near = "close"; this.come(54); for (const p of [L, R]) p.base = { bout: 1, bx: 26, by: -104 }; }], [0.55, () => { for (const p of [L, R]) p.base = { bout: 1, bx: 56, by: -118 }; }], [0.7, () => { clapLines(this.air, [this.mid, this.ground - 120 * L.size]); L.bump(-0.7); R.bump(-0.7); L.feel("laugh", 1.2, false); R.feel("laugh", 1.2, false); }], [0.95, () => this.part()], [1.7, () => {}]]); },
    hug: () => { const { L, R } = this; this.play([[0, () => { L.see(R.top(), 0.8); R.see(L.top(), 0.8); this.near = "close"; this.come(46, 110); }], [0.5, () => { this.near = "hug"; L.base = R.base = { roll: 0.12, fx: 3 }; }], [0.75, () => { L.feel("happy", 1.8, false); R.feel("happy", 1.8, false); hearts(this.air, [this.mid, this.ground - 142 * L.size], 4); L.bump(0.4); R.bump(0.4); }], [1.4, () => hearts(this.air, [this.mid, this.ground - 142 * L.size], 3)], [2.3, () => this.part()], [2.9, () => {}]]); },
    kiss: () => { const [a, b] = this.pair(); this.play([[0, () => { a.see(b.top(), 0.7); this.near = "close"; this.come(52); }], [0.45, () => { a.feel("kiss", 1, false); a.base = { roll: 0.3, fx: 7 }; }], [0.85, () => { hearts(this.air, [this.mid, this.ground - 104 * a.size], 5); b.bump(-0.6); b.feel("shock", 0.5, false); }], [1.35, () => { this.part(); b.feel("love", 1.8, false); }], [2.4, () => a.feel("happy", 0.9, false)], [3.1, () => {}]]); },
    dance: () => this.play([[0, () => { for (const p of [this.L, this.R]) { p.do("dance"); p.feel("happy", 3.1, false); } }], [3.4, () => {}]]),
    show: () => { const [a, b] = this.pair(); this.play([[0, () => a.feel("strong", 2.2)], [0.5, () => b.see(a.top(), 1.4)], [1.1, () => b.feel("laugh", 1.5)], [2.8, () => {}]]); },
    whisper: () => { const [a, b] = this.pair(); this.play([[0, () => { this.near = "close"; this.come(52); a.see(b.top(), 1.4); }], [0.4, () => { a.base = { roll: 0.2, fx: 6 }; a.talk(0.9); }], [1.35, () => { this.part(); b.feel("laugh", 1.4); }], [1.6, () => a.feel("laugh", 1.1, false)], [3, () => {}]]); },
    hops: () => { const [a, b] = this.pair(); this.play([[0, () => a.do("hop")], [0.4, () => b.do("hop")], [0.8, () => a.do("hop")], [1.25, () => { a.do("hop"); b.do("hop"); }], [2, () => {}]]); },
    hello: () => this.play([[0, () => this.L.do("wave")], [0.18, () => this.R.do("wave")], [1.8, () => {}]]),
    selfie: () => { const [a, b] = this.pair(); this.play([[0, () => { this.near = "close"; this.come(50); }], [0.5, () => { for (const p of [this.L, this.R]) { p.see([this.mid, this.ground - 210], 1.8); p.feel("cool", 1.9, false); } a.base = { bout: 1, bx: 58, by: -128 }; }], [1.5, () => { clapLines(this.air, [this.mid, this.ground - 176 * a.size]); }], [1.9, () => { a.feel("laugh", 1.2); b.feel("silly", 1.3, false); this.part(); }], [3.2, () => {}]]); },
    copy: () => { const [a, b] = this.pair(), m = (["stretch", "bounce", "wiggle", "clap", "tip"] as const)[Math.floor(Math.random() * 5)]; this.play([[0, () => { b.see(a.top(), 1.6); a.do(m); }], [1.7, () => { a.see(b.top(), 2); b.do(m); }], [2.9, () => a.feel("lol", 1.3)], [3.5, () => b.feel("shy", 1.4)], [4.8, () => {}]]); },
    tickle: () => { const [a, b] = this.pair(); this.play([[0, () => { this.near = "close"; this.come(52); a.see(b.top(), 1); }], [0.45, () => { a.do("push", "push"); b.feel("lol", 1.7); }], [2, () => { this.part(); b.do("push"); a.feel("laugh", 1.2); }], [3.3, () => {}]]); },
    twist: () => this.play([[0, () => { this.L.do("wiggle", "bounce"); }], [0.65, () => { this.R.do("wiggle", "bounce"); }], [2.2, () => { for (const p of [this.L, this.R]) { p.do("clap"); p.feel("star", 1.4, false); } }], [3.8, () => {}]]),
    bored: () => { const [a, b] = this.pair(); this.play([[0, () => a.do("sigh")], [1, () => b.do("tap")], [3.2, () => { a.see(b.top(), 1); a.do("push"); }], [3.45, () => { b.bump(-1); b.feel("laugh", 1.1, false); }], [4.7, () => {}]]); },
  };
  skit(name?: string) {
    const pool = this.mood.quiet ? ["bored", "bored", "glance", "hello", "whisper"] : this.mood.close ? ["dance", "hops", "hug", "kiss", "five", "glance", "twist", "selfie"] : ["glance", "hands", "hug", "kiss", "five", "dance", "show", "whisper", "hops", "hello", "selfie", "copy", "tickle", "twist"];
    let pick = name ?? pool[Math.floor(Math.random() * pool.length)];
    if (!name && pick === this.lastSkit) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    this.lastSkit = pick;
    this.skits[pick]?.();
  }

  /** Something really happened. `who` did it. */
  moment(m: Moment, who?: Role): void {
    this.lift();
    const a = who ? this.pea(who) : this.L, b = this.other(a), free = !this.rope;
    if (this.near) this.part();
    switch (m) {
      case "message": case "answer": return this.play([[0, () => { a.feel("calm", 1.8, false); a.do("hop"); a.talk(1.7); }], [0.25, () => { b.see(a.top(), 2); b.feel("look", 0.8, false); }], [1, () => b.feel("happy", 1.6, false)], [2, () => {}]]);
      case "photo": return this.play([[0, () => a.feel("cool", 2.2)], [0.3, () => { b.see(a.top(), 1.4); b.feel("shock", 0.7); }], [1, () => b.feel("love", 1.8, false)], [2.6, () => {}]]);
      case "here": return this.play([[0, () => { a.feel("happy", 0.7, false); a.do("hop", free ? "wave" : "nod"); }], [0.5, () => { b.see(a.top(), 1.6); b.do(free ? "wave" : "nod"); b.feel("laugh", 1.4, false); }], [2.3, () => {}]]);
      case "typing": a.talk(2.4); return void b.see(a.top(), 2);
      case "plate": return this.play([[0, () => a.feel("wink", 1.8)], [0.5, () => { b.feel("look", 2.2, false); b.do("think"); }], [3, () => {}]]);
      case "open": case "goal": case "party": return this.play([[0, () => { for (const p of [a, b]) { p.do(free ? "cheer" : "hop"); p.feel("laugh", 1.8, false); } confetti(this.air, [this.mid, this.ground - 90], 32); }], [1.9, () => free && this.skit(m === "goal" ? "five" : "hug")], [2, () => {}]]);
      case "poke": return this.play([[0, () => { a.see(b.top(), 1); a.do(free ? "push" : "nod"); }], [0.16, () => { b.bump(-1.1); b.feel("laugh", 1.4, false); }], [0.7, () => a.feel("laugh", 0.9, false)], [1.6, () => {}]]);
      case "win": return this.play([[0, () => { a.feel("laugh", 2.4, false); a.do(free ? "cheer" : "hop"); confetti(this.air, a.top(), 22); b.feel("cry", 2.4); }], [2.5, () => free && this.skit("hug")], [2.6, () => {}]]);
      case "lose": return this.moment("win", b.role);
      case "game": return this.play([[0, () => a.feel(free ? "strong" : "wink", 1.4)], [0.3, () => { b.see(a.top(), 1.2); b.feel("look", 1.8, false); }], [2.4, () => {}]]);
      case "hello": return void this.skit("hello");
    }
  }
  touch(x: number, y: number): { role: Role; kind: "poke" | "tickle" | "dizzy" } | null {
    const p = [this.L, this.R].filter((q) => q.hit(x, y)).sort((a, b) => Math.abs(x - a.pose.x) - Math.abs(x - b.pose.x))[0];
    if (!p) return null;
    this.lift();
    if (this.script && !this.near) this.script = null;
    const kind = p.press(x, y), o = this.other(p);
    o.see(p.top(), 1.3);
    if (kind === "tickle") o.feel("laugh", 1.2, false);
    if (kind === "dizzy") o.feel("shock", 1);
    this.next = this.t + rnd(3, 5);
    return { role: p.role, kind };
  }

  step(dt: number, idle: number) {
    this.t += dt;
    const { L, R, script: sc } = this;
    if (sc) {
      sc.t += dt;
      while (sc.at < sc.steps.length && this.script === sc && sc.t >= sc.steps[sc.at][0]) sc.steps[sc.at++][1]();
      if (this.script === sc && sc.at >= sc.steps.length) { this.script = null; this.next = this.t + rnd(3.6, 7); }
    } else if (!this.rope && !this.dozing && this.t > this.next && !L.touched && !R.touched && !this.mood.asleep.some(Boolean)) this.skit();
    // Left alone long enough, they nod off against each other.
    if (idle > 75 && !this.dozing && !sc && !this.rope) { this.dozing = true; L.do("yawn"); this.play([[1, () => R.do("yawn")], [2.6, () => { for (const p of [L, R]) { p.feel("sleep", 1e6, false); p.base = { roll: 0.12 }; } }], [2.7, () => {}]]); }

    if (this.rope) this.tug(dt, this.rope);
    else {
      for (const p of [L, R]) { const home = this.homeOf(p); if (!this.script && Math.abs(p.pose.x - home) > 2 && !p.walking) p.go(home, 130); }
      if (this.near === "hands") {
        const sw = Math.sin(this.t * 4.4), at: P2 = [this.mid + sw * 1.5, this.ground - 40 - Math.abs(sw) * 5];
        for (const p of [L, R]) p.base = { bout: 1, bx: (at[0] - p.pose.x) * p.flip, by: at[1] - p.pose.y, roll: Math.sin(this.t * 2.2) * 0.05 * p.flip };
      }
    }
    L.step(dt); R.step(dt);
    if (!this.rope) { const gap = R.pose.x - L.pose.x, least = 44 * (L.size + R.size); if (gap < least) { L.pose.x -= (least - gap) / 2; R.pose.x += (least - gap) / 2; } }
    drift(this.air, dt);
  }

  private tug(dt: number, r: Rope) {
    const { L, R, t } = this;
    this.pullNow += (r.pull - this.pullNow) * Math.min(1, dt * (r.run ? 9 : 3));
    // Every so often one of them heaves and the other slides.
    this.heave.k *= Math.exp(-dt * 2.2);
    if (!r.run && !this.script && t > this.heave.t) {
      const s = Math.random() < 0.5 - this.pullNow * 0.3 ? -1 : 1, [a, b] = s < 0 ? [L, R] : [R, L];
      this.heave = { t: t + rnd(1.3, 2.9), k: s };
      a.bump(-0.45); b.bump(0.35, -0.5); dust(this.air, b.pose.x, this.ground, 0.7);
    }
    const wob = Math.sin(t * 2.3) * 1.4 + (r.run ? Math.sin(t * 31) * 1.2 : 0), hold = this.hold, shift = this.pullNow * hold.slide + this.heave.k * 7 + wob;
    for (const p of [L, R]) {
      const home = this.mid - p.flip * hold.at + shift;
      p.pose.x += (home - p.pose.x) * Math.min(1, dt * 10);
      p.base = { lean: (-hold.lean * Math.PI) / 180 - (this.heave.k * p.flip < -0.2 ? 0.05 : 0), squash: r.run ? -0.04 : 0 };
    }
    const fx = this.pullNow * hold.flag + this.heave.k * 9 + wob, f = this.flag;
    f.v += (-f.turn * 60 - f.v * 3) * dt + (fx - f.x) * 0.16; f.turn = Math.max(-0.8, Math.min(0.8, f.turn + f.v * dt)); f.x = fx;
  }

  draw(g: CanvasRenderingContext2D) {
    const { L, R } = this;
    if (this.rope) { const y = this.ground - 58; drawRope(g, [L.pose.x + this.hold.reach, y], [R.pose.x - this.hold.reach, y], this.mid + this.flag.x, this.flag.turn, Math.sin(this.t * 9) * 0.6); }
    drawPea(g, L); drawPea(g, R);
    if (this.near === "hug") for (const p of [L, R]) {
      const o = this.other(p), a = p.spot(26, -56), b = o.spot(8, p === L ? -46 : -60);
      g.lineCap = "round"; g.lineWidth = 12 * p.size; g.strokeStyle = SKIN[p.role][1];
      g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 7, b[0], b[1]); g.stroke();
    }
    drawBits(g, this.air);
  }
}
export type { MoveName };
