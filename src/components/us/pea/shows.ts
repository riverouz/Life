import type { Painter, V3 } from "./gl";
import { drawCloche, drawPea, drawRope, drawShadow, drawSprites, mix3, type View } from "./pose";
import { confetti, drift, flying, hearts, Pea, puff, sparks, steam, type Air, type Face, type MoveName } from "./pea";
import type { Show } from "./stage";
import type { Role } from "@/lib/duo/types";

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** One of them alone: a portrait, a sticker, a seat at a game. */
export class Solo implements Show {
  pea: Pea;
  air: Air = [];
  constructor(role: Role, face: Face, look: number, readonly bust: boolean, public box: Show["box"], readonly own = false) {
    this.pea = new Pea(role, { face, look, legs: !bust, air: this.air });
    this.pea.near = look > 0 ? -1 : 1;
    this.pea.toward = look >= 0 ? 1 : -1;
  }
  get busy() { return this.pea.busy || this.air.some((b) => b.kind === 5); }
  attend(at: V3, secs: number) { if (this.pea.now !== "sleep") this.pea.see([at[0], at[1], 40], secs); }
  /** The button it stands on was pressed. */
  tapped(at: V3) { if (this.own || !this.pea.hit(at[0], at[1])) return; this.pea.press(at[0], at[1]); setTimeout(() => this.pea.release(), 90); }
  step(dt: number) { this.pea.step(dt); drift(this.air, dt); }
  settle() { this.air.length = 0; this.pea.settle(); }
  draw(g: Painter, v: View) {
    if (!this.bust) { g.depth(false); drawShadow(g, v, this.pea); }
    g.depth(true); drawPea(g, v, this.pea);
    g.depth(false); drawSprites(g, v, [...this.pea.marks(), ...flying(this.air)]);
  }
}

export type Moment = "message" | "photo" | "here" | "typing" | "plate" | "open" | "goal" | "poke" | "win" | "lose" | "game" | "hello" | "answer" | "party";
type Step = [number, () => void];

/** The two of them in one place, aware of each other. `L` stands on the left of the screen. */
export class Duet implements Show {
  L: Pea; R: Pea;
  air: Air = [];
  /** Their feelings when nothing special goes on. */
  rope: { pull: number; run: boolean } | null = null;
  /** Nobody has written for hours; the wedding is close; it's late. */
  mood: { quiet: boolean; close: boolean; asleep: [boolean, boolean] } = { quiet: false, close: false, asleep: [false, false] };
  private script: { t: number; at: number; steps: Step[] } | null = null;
  private next = rnd(2.2, 4);
  private apart: number;
  private hands = 0;
  private near = 0;
  private flag = { x: 0, v: 0, turn: 0 };
  private pullNow = 0;
  private heave = { t: 1.5, k: 0 };
  private t = 0;
  private dozing = false;
  private lastSkit = "";
  constructor(left: Role, right: Role, public box: Show["box"], private home = 62, private ropeAt = 104) {
    this.L = new Pea(left, { look: 0.12, air: this.air });
    this.R = new Pea(right, { look: -0.12, air: this.air });
    this.L.toward = 1; this.R.toward = -1; this.L.near = -1; this.R.near = 1;
    this.apart = home;
    this.L.pose.x = -home; this.R.pose.x = home;
  }
  pea(role: Role) { return this.L.role === role ? this.L : this.R; }
  other(p: Pea) { return p === this.L ? this.R : this.L; }
  get busy() { return this.L.busy || this.R.busy || !!this.script || (!!this.rope && (this.rope.run || Math.abs(this.heave.k) > 0.35)) || this.air.some((b) => b.kind === 5); }
  attend(at: V3, secs: number) {
    this.lift();
    for (const p of [this.L, this.R]) if (p.now !== "sleep" && !this.near) p.see([at[0], at[1], 70], secs);
  }
  private lift() {
    if (!this.dozing) return;
    this.dozing = false;
    for (const p of [this.L, this.R]) if (!this.mood.asleep[p === this.L ? 0 : 1]) { p.setFace("calm"); p.do("gasp"); }
  }
  setRope(r: { pull: number; run: boolean } | null) {
    if (r && !this.rope) { this.script = null; this.part(); this.pullNow = r.pull; this.L.pose.x = -this.ropeAt; this.R.pose.x = this.ropeAt; }
    if (!r && this.rope) for (const p of [this.L, this.R]) { p.base = {}; p.hold = [null, null]; p.setFace("calm"); }
    this.rope = r;
  }
  play(steps: Step[]) { this.script = { t: 0, at: 0, steps }; }

  // ------------------------------------------------------- what they do together
  private skits: Record<string, () => void> = {
    glance: () => { const [a, b] = this.pair(); this.play([[0, () => a.see(b.top(), 2.2)], [0.45, () => b.see(a.top(), 1.8)], [0.9, () => { a.feel("happy", 1.4, false); b.do("shy"); }], [2.4, () => {}]]); },
    five: () => {
      const { L, R } = this;
      const up = (y: number, x: number) => { L.hold[1] = [-x, y, 34]; R.hold[0] = [x, y, 34]; };
      this.play([[0, () => { L.see(R.top(), 1.6); R.see(L.top(), 1.6); this.close(50); up(80, 22); this.near = 1; }], [0.55, () => up(106, 3)], [0.68, () => { sparks(this.air, [0, 108, 34], 7); L.bump(-0.7); R.bump(0.7); L.feel("laugh", 1.2, false); R.feel("laugh", 1.2, false); }], [0.95, () => this.part()], [1.6, () => {}]]);
    },
    hug: () => {
      const { L, R } = this;
      this.play([[0, () => { L.see(R.top(), 1); R.see(L.top(), 1); this.close(45, 110); }], [0.35, () => { this.near = 1; L.base = { ...L.base, roll: 0.1, head: 0.1 }; R.base = { ...R.base, roll: -0.1, head: -0.1 }; }], [0.7, () => { L.feel("happy", 2, false); R.feel("happy", 2, false); L.pose.blush = R.pose.blush = 1.5; hearts(this.air, [0, 140, 20], 4); L.bump(0.5); R.bump(-0.5); }], [1.3, () => hearts(this.air, [0, 140, 20], 3)], [2.1, () => this.part()], [2.7, () => {}]]);
      this.hugging = true;
    },
    kiss: () => {
      const [a, b] = this.pair(), s = a === this.L ? 1 : -1;
      this.play([[0, () => { a.see(b.top(), 0.8); this.close(51); }], [0.45, () => { a.feel("kiss", 1, false); a.base = { ...a.base, roll: s * 0.27, hip: s * 0.5, head: s * 0.55 }; }], [0.85, () => { hearts(this.air, [s * 8, 96, 30], 5); b.bump(s * 0.6); b.feel("shock", 0.5, false); }], [1.35, () => { b.feel("love", 1.9, false); this.part(); }], [2.4, () => a.feel("happy", 0.9, false)], [3, () => {}]]);
    },
    dance: () => this.play([[0, () => { this.L.do("dance"); this.R.do("dance"); this.L.feel("happy", 3.1, false); this.R.feel("happy", 3.1, false); }], [3.3, () => {}]]),
    show: () => { const [a, b] = this.pair(); this.play([[0, () => a.feel("strong", 2.2)], [0.5, () => b.see(a.top(), 2)], [1.1, () => { b.feel("laugh", 1.5, false); b.do("clap"); }], [2.8, () => {}]]); },
    whisper: () => { const [a, b] = this.pair(), s = a === this.L ? 1 : -1; this.play([[0, () => { this.close(47); a.see(b.top(), 1.6); }], [0.4, () => { a.base = { ...a.base, roll: s * 0.17 }; a.talk(0.9); }], [1.35, () => { this.part(); b.feel("laugh", 1.4); }], [1.6, () => a.feel("laugh", 1.1, false)], [2.8, () => {}]]); },
    hops: () => { const [a, b] = this.pair(); this.play([[0, () => a.do("hop")], [0.4, () => b.do("hop")], [0.8, () => a.do("hop")], [1.2, () => { a.do("hop"); b.do("hop"); }], [2, () => {}]]); },
    hello: () => this.play([[0, () => { this.L.do("wave"); }], [0.18, () => this.R.do("wave")], [1.7, () => {}]]),
    bored: () => { const [a, b] = this.pair(); this.play([[0, () => a.do("sigh")], [1, () => b.do("tap")], [3.2, () => { a.see(b.top(), 1); a.do("push"); }], [3.45, () => { b.bump(a === this.L ? 1 : -1); b.feel("laugh", 1.1, false); }], [4.6, () => {}]]); },
  };
  private hugging = false;
  private pair(): [Pea, Pea] { return Math.random() < 0.5 ? [this.L, this.R] : [this.R, this.L]; }
  private close(x: number, pace = 150) { this.L.go(-x, pace); this.R.go(x, pace); }
  private part() {
    this.near = 0; this.hugging = false;
    for (const p of [this.L, this.R]) p.base = {};
    this.close(this.apart);
  }
  skit(name?: string) {
    const pool = this.mood.quiet ? ["bored", "bored", "glance", "hello", "whisper"] : this.mood.close ? ["dance", "hops", "hug", "kiss", "five", "glance"] : ["glance", "five", "hug", "kiss", "dance", "show", "whisper", "hops", "hello"];
    let pick = name ?? pool[Math.floor(Math.random() * pool.length)];
    if (!name && pick === this.lastSkit) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    this.lastSkit = pick;
    this.skits[pick]?.();
  }

  /** Something really happened. `who` did it. */
  moment(m: Moment, who?: Role): void {
    this.lift();
    const a = who ? this.pea(who) : this.L, b = this.other(a), s = a === this.L ? 1 : -1;
    const wakeUp = () => { for (const p of [a, b]) if (p.face === "sleep") p.setFace("calm"); };
    const ropeOff = !this.rope;
    if (this.near) this.part();
    switch (m) {
      case "message": case "answer": wakeUp(); return this.play([[0, () => { a.do("hop"); a.talk(1.7); }], [0.25, () => { b.see(a.top(), 2); b.feel("look", 0.8, false); }], [0.9, () => b.feel("happy", 1.6, false)], [2, () => {}]]);
      case "photo": wakeUp(); return this.play([[0, () => { a.feel("cool", 2.2); }], [0.3, () => { b.see(a.top(), 1.6); b.feel("shock", 0.7); }], [1, () => b.feel("love", 1.8, false)], [2.6, () => {}]]);
      case "here": a.setFace("calm"); return this.play([[0, () => { a.do("hop", "wave"); a.feel("happy", 0.6, false); }], [0.5, () => { b.see(a.top(), 1.8); b.do(ropeOff ? "wave" : "nod"); b.feel("laugh", 1.4, false); }], [2.2, () => {}]]);
      case "typing": a.talk(2.4); return void b.see(a.top(), 2);
      case "plate": return this.play([[0, () => a.feel("wink", 1.8)], [0.5, () => { b.see(a.top(), 1); b.do("think"); }], [3, () => {}]]);
      case "open": case "goal": case "party": return this.play([[0, () => { a.do("cheer"); b.do("cheer"); a.feel("laugh", 1.8, false); b.feel("laugh", 1.8, false); confetti(this.air, [0, 90, 30], 34); }], [1.9, () => ropeOff && this.skit(m === "goal" ? "five" : "hug")], [2, () => {}]]);
      case "poke": return this.play([[0, () => { a.see(b.top(), 1); a.do("push"); }], [0.16, () => { b.bump(s * 1.15); b.feel("laugh", 1.4, false); }], [0.7, () => a.feel("laugh", 0.9, false)], [1.6, () => {}]]);
      case "win": return this.play([[0, () => { a.feel("laugh", 2.4, false); a.do("cheer"); confetti(this.air, a.top(), 22); b.feel("cry", 2.4); }], [2.5, () => ropeOff && this.skit("hug")], [2.6, () => {}]]);
      case "lose": return this.moment("win", b.role);
      case "game": return this.play([[0, () => { a.feel("strong", 1.4); }], [0.3, () => { b.see(a.top(), 1.2); b.do("think"); }], [2.4, () => {}]]);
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
    const { L, R } = this;
    const sc = this.script;
    if (sc) {
      sc.t += dt;
      while (sc.at < sc.steps.length && this.script === sc && sc.t >= sc.steps[sc.at][0]) sc.steps[sc.at++][1]();
      if (this.script === sc && sc.at >= sc.steps.length) { this.script = null; this.next = this.t + rnd(3.4, 7); }
    } else if (!this.rope && !this.dozing && this.t > this.next && !L.touched && !R.touched && !this.mood.asleep.some(Boolean)) this.skit();

    // Left alone long enough, they nod off against each other.
    if (idle > 75 && !this.dozing && !sc && !this.rope) { this.dozing = true; L.do("yawn"); this.play([[1, () => R.do("yawn")], [2.6, () => { L.setFace("sleep"); R.setFace("sleep"); }], [2.7, () => {}]]); }
    const lean = this.dozing && L.face === "sleep" ? 1 : 0;

    if (this.rope) this.tug(dt, this.rope);
    else {
      for (const p of [L, R]) { p.look = p.toward * 0.12; if (!this.script && Math.abs(Math.abs(p.pose.x) - this.apart) > 3 && !p.walking) p.go(-p.toward * this.apart, 130); }
      if (!sc) { L.base = lean ? { roll: 0.09 } : {}; R.base = lean ? { roll: -0.09 } : {}; }
      // Hand in hand, unless their hands are busy.
      const free = !this.near && !L.walking && !R.walking && this.rest(L) && this.rest(R);
      this.hands += ((free ? 1 : 0) - this.hands) * Math.min(1, dt * 6);
      if (this.hugging && this.near) {
        L.hold[1] = [R.pose.x + 24, 60, 52]; R.hold[0] = [L.pose.x - 24, 50, 54];
      } else if (!this.near) {
        const sw = Math.sin(this.t * 1.9), mid: V3 = [(L.pose.x + R.pose.x) / 2 + sw * 2.5, 36 + Math.abs(sw) * 3 + (L.pose.y + R.pose.y) / 2, 24 + sw * 7];
        L.hold[1] = [mid[0] - 3, mid[1], mid[2]]; R.hold[0] = [mid[0] + 3, mid[1] + 1, mid[2] + 4];
      }
      const grip = this.near && (L.hold[1] || R.hold[0]) && (this.hugging || this.lastSkit === "five") ? 1 : this.hands;
      for (const p of [L, R]) p.base = { ...p.base, grip };
      L.hold[0] = null; R.hold[1] = null;
    }
    L.step(dt); R.step(dt);
    if (!this.rope) this.apartness();
    drift(this.air, dt);
  }
  private rest(p: Pea) { return p.now === "calm" || p.now === "happy" || p.now === "look" || p.now === "sleep" || p.now === "wink" ? !p.gesturing : false; }
  /** Soft bodies don't pass through each other. */
  private apartness() {
    const { L, R } = this, gap = R.pose.x - L.pose.x, min = 90;
    if (gap < min) { const k = (min - gap) / 2; L.pose.x -= k; R.pose.x += k; }
  }

  private tug(dt: number, r: { pull: number; run: boolean }) {
    const { L, R, t } = this;
    this.pullNow += (r.pull - this.pullNow) * Math.min(1, dt * (r.run ? 9 : 3));
    // Every so often one of them heaves and the other slides.
    this.heave.k *= Math.exp(-dt * 2.2);
    if (!r.run && !this.script && t > this.heave.t) {
      const s = Math.random() < 0.5 - this.pullNow * 0.3 ? -1 : 1;
      this.heave = { t: t + rnd(1.3, 2.9), k: s };
      const [a, b] = s < 0 ? [L, R] : [R, L];
      a.bump(s * 0.5); b.bump(s * 0.35, -0.6);
      puff(this.air, { kind: 6, at: [b.pose.x - b.toward * -20, 5, 14], w: 7, h: 5, v: [-b.toward * 46, 12, 0], life: 0.45, a: 0.5, grow: 18 });
    }
    const wob = Math.sin(t * 2.3) * 1.6 + (r.run ? Math.sin(t * 31) * 1.4 : 0), shift = this.pullNow * 24 + this.heave.k * 8 + wob;
    const rest = (x: number) => x + shift;
    L.pose.x += (rest(-this.ropeAt) - L.pose.x) * Math.min(1, dt * 10); R.pose.x += (rest(this.ropeAt) - R.pose.x) * Math.min(1, dt * 10);
    const y = 59, sag = 3 + Math.sin(t * 9) * 0.8;
    for (const p of [L, R]) {
      const s = p.toward, back = -s * (0.17 + (this.heave.k * -s > 0.2 ? 0.07 : 0)), win = -s * this.pullNow;
      const calm = !!this.script;
      const f: Face = calm ? p.face : r.run ? "grit" : win > 0.08 ? "laugh" : win < -0.08 ? "grit" : "calm";
      if (!calm && f !== p.face) { p.face = f; }
      p.look = s * 0.62;
      p.base = { lean: back, grip: 1, frx: s < 0 ? 6 : 11, flx: s < 0 ? -11 : -6, frz: 5 * s, flz: -5 * s, squash: r.run ? -0.05 : -0.02 };
      const a: V3 = [p.pose.x + s * 47, y - 1, 40], b: V3 = [p.pose.x + s * 27, y - 4, 50];
      p.hold = s > 0 ? [b, a] : [a, b];
    }
    // the flag swings after the rope
    const fx = this.pullNow * 58 + this.heave.k * 10 + wob, f = this.flag;
    f.v += (-f.turn * 60 - f.v * 3) * dt - (fx - f.x) * 0.16; f.turn += f.v * dt; f.x = fx;
    f.turn = Math.max(-0.9, Math.min(0.9, f.turn));
    this.ropeLine = [[L.pose.x + 28, y - 4, 45], [R.pose.x - 28, y - 4, 45], sag];
  }
  private ropeLine: [V3, V3, number] | null = null;

  settle() {
    this.air.length = 0; this.script = null;
    for (let i = 0; i < 40; i++) { this.next = this.t + 9; this.heave.t = this.t + 9; this.step(0.03, 0); }
    this.L.settle(); this.R.settle();
  }
  draw(g: Painter, v: View) {
    g.depth(false); drawShadow(g, v, this.L); drawShadow(g, v, this.R);
    g.depth(true);
    if (this.rope && this.ropeLine) {
      const [a, b, sag] = this.ropeLine;
      drawRope(g, v, a, b, sag);
      const m = mix3(a, b, 0.5), x = this.flag.x, h = 17;
      g.depth(false);
      drawSprites(g, v, [{ kind: 7, at: [x + Math.sin(this.flag.turn) * h, m[1] - sag * 0.75 - Math.cos(this.flag.turn) * h, 40], w: 11, h, turn: this.flag.turn, col: [1, 0.36, 0.3], a: 1 }]);
      g.depth(true);
    }
    drawPea(g, v, this.L); drawPea(g, v, this.R);
    g.depth(false); drawSprites(g, v, [...this.L.marks(), ...this.R.marks(), ...flying(this.air)]);
  }
}

export type DishState = "peek" | "sat" | "open";
/** The covered dish, and whoever minds it: hiding under the lid, or sitting on it with a secret. */
export class Dish implements Show {
  pea: Pea;
  air: Air = [];
  state: DishState;
  private lid = { lift: 0, vl: 0, tip: 0, vt: 0, slide: 0, sq: 0, vs: 0 };
  private t = Math.random() * 9;
  private next = rnd(1.4, 3);
  private gone = 0;
  constructor(readonly role: Role, sitter: Role, state: DishState, public box: Show["box"], readonly own = false) {
    this.pea = new Pea(sitter, { legs: false, air: this.air });
    this.state = state;
    this.place(true);
  }
  get busy() { return this.pea.busy || Math.abs(this.lid.vl) > 8 || Math.abs(this.lid.vt) > 0.3 || (this.state === "open" && this.gone < 2); }
  set(state: DishState) {
    if (state === this.state) return;
    this.state = state;
    if (state === "open") { this.pea.jump(70); this.pea.feel("laugh", 3, false); this.lid.vl = 420; this.lid.vt = 2.6; this.gone = 0; confetti(this.air, [0, 60, 40], 30); for (let i = 0; i < 6; i++) steam(this.air, [0, 34, 30]); }
    else this.place(false);
  }
  private place(now: boolean) {
    const p = this.pea;
    p.hold = [null, null];
    p.base = this.state === "peek" ? { size: 0.7 } : { size: 0.92, z: 8, hlx: 1, hly: -33, hlz: 22, hrx: 1, hry: -33, hrz: 22, hlb: 12, hrb: 12 };
    if (now) { p.pose.size = p.base.size!; p.floor = p.pose.y = this.state === "peek" ? 13 : 93; if (this.state === "peek") this.lid.lift = 80; }
  }
  attend(at: V3, secs: number) { this.pea.see([at[0], at[1], 60], secs); }
  tapped(at: V3) { if (!this.own && this.hit(at[0], at[1])) { this.touch(at[0], at[1]); setTimeout(() => this.pea.release(), 90); } }
  hit(x: number, y: number) { return Math.abs(x) < 104 && y > -6 && y < 250; }
  touch(x: number, y: number) {
    if (this.state === "sat" && this.pea.hit(x, y)) { this.pea.press(x, y); return; }
    this.lid.vt += (x > 0 ? 1 : -1) * 1.5; this.lid.vl += 70; this.lid.vs -= 1.6;
    this.pea.feel(this.state === "sat" ? "shock" : "look", 0.8, false);
    if (this.state === "sat") this.pea.do("shake");
  }
  step(dt: number) {
    this.t += dt;
    const { lid, pea, t } = this;
    const spring = (x: number, v: number, to: number, w: number, z: number): [number, number] => { v += (w * w * (to - x) - 2 * z * w * v) * dt; return [x + v * dt, v]; };
    if (this.state === "open") {
      this.gone += dt;
      [lid.lift, lid.vl] = spring(lid.lift, lid.vl, 175, 7, 0.75); [lid.tip, lid.vt] = spring(lid.tip, lid.vt, 0.5, 6, 0.6); lid.slide += (54 - lid.slide) * Math.min(1, dt * 5);
      if (Math.random() < dt * 5 && this.gone < 1.6) steam(this.air, [0, 34, 30]);
    } else if (this.state === "peek") {
      // Under the lid, holding it up for a look around, ducking back now and then.
      const up = Math.sin(t * 0.8) > -0.45;
      pea.floor = pea.pose.y = 13;
      [lid.lift, lid.vl] = spring(lid.lift, lid.vl, up ? 80 + pea.pose.squash * 40 : 0, up ? 15 : 21, 0.5);
      [lid.tip, lid.vt] = spring(lid.tip, lid.vt, up ? -0.1 - pea.pose.roll * 0.8 - pea.pose.head * 0.14 : 0, 13, 0.4);
      if (lid.lift < 0) { lid.lift = 0; lid.vl *= -0.35; }
      lid.slide = 0;
      const rim = (s: number): V3 => [s * 47, 11 + lid.lift + s * 47 * Math.sin(lid.tip), 34];
      pea.hold = [rim(-1), rim(1)];
      pea.base = { size: 0.7, grip: up ? 1 : 0.4, squash: up ? 0 : -0.26 };
    } else {
      if (t > this.next) {
        this.next = t + rnd(2.4, 5);
        const pick: MoveName = (["sway", "think", "nod", "giggle", "wave"] as const)[Math.floor(Math.random() * 5)];
        if (Math.random() < 0.4) { lid.vl += 90; lid.vt += rnd(-1, 1); pea.feel("wink", 1.2, false); for (let i = 0; i < 2; i++) steam(this.air, [0, 26, 30]); } else pea.do(pick);
      }
      [lid.lift, lid.vl] = spring(lid.lift, lid.vl, 0, 26, 0.35); [lid.tip, lid.vt] = spring(lid.tip, lid.vt, pea.pose.roll * 0.12, 22, 0.25);
      if (lid.lift < 0) { lid.lift = 0; lid.vl *= -0.35; }
      lid.slide *= 1 - Math.min(1, dt * 8);
      pea.floor = 93 + lid.lift;
      if (pea.pose.y < pea.floor) pea.pose.y = pea.floor;
      pea.pose.x = -Math.sin(lid.tip) * 98;
    }
    [lid.sq, lid.vs] = spring(lid.sq, lid.vs, this.state === "sat" ? Math.min(0, pea.pose.squash) * 0.12 : 0, 24, 0.3);
    if (this.state === "open") { pea.floor = 0; pea.hold = [null, null]; pea.pose.x += (-74 - pea.pose.x) * Math.min(1, dt * 4); }
    pea.step(dt);
    drift(this.air, dt);
  }
  settle() { this.air.length = 0; for (let i = 0; i < 50; i++) this.step(0.03); this.pea.settle(); }
  draw(g: Painter, v: View) {
    const { lid, pea } = this;
    g.depth(false);
    drawSprites(g, v, [{ kind: 0, at: [6, -2, 0], w: 128, h: 17, turn: 0, col: v.night > 0.5 ? [0.02, 0.03, 0.1] : [0.3, 0.2, 0.05], a: 0.2 }]);
    g.depth(true);
    const o = { x: 0, y: 0, k: 1, lift: lid.lift, tip: lid.tip, slide: lid.slide, squash: lid.sq };
    drawCloche(g, v, this.role, o);
    drawPea(g, v, pea);
    g.depth(false); drawSprites(g, v, [...pea.marks(), ...flying(this.air)]);
  }
}
export { MOVES } from "./pea";
