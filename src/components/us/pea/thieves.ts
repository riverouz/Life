import type { Role } from "@/lib/duo/types";
import { type P2 } from "./draw";
import { add } from "./pea";
import { Duet } from "./shows";

type Bite = { x: number; up: boolean; age: number; seed: number };
/** How long a bite stays in a photo before the photo is whole again. */
const HEALS = 9;

/**
 * The two of them between two plates, standing on the edge where the photos meet. Each goes for the
 * other one's: `down` is whoever wants the photo below. Sometimes it works, sometimes they're caught.
 */
export class Thieves extends Duet {
  down: Role | null = null;
  /** Nothing to steal while the lids are on. */
  open = false;
  paper = "#fff";
  private bites: Bite[] = [];
  private turn = Math.random() < 0.5 ? 0 : 1;
  private tries = 0;
  private hungry = true;
  private caughtRoles = new Set<Role>();

  skit(name?: string): void {
    if (!this.open) return super.skit(name ?? ["show", "bored", "hello"][Math.floor(Math.random() * 3)]);
    if (name || (!this.hungry && this.tries % 3 === 2)) { this.tries++; return super.skit(name ?? "hello"); }
    this.steal(this.turn++ % 2 ? this.L : this.R);
  }
  /** One of them goes for a bite. */
  steal(a = this.L): void {
    const b = this.other(a), k = a.size, home = this.mid - a.flip * this.apart, up = a.role !== this.down;
    const spot: P2 = [home + a.flip * 74 * k, this.ground + (up ? -12 : 12)];
    // The first one always gets away with it, and nobody is caught twice in a row.
    const caught = !this.hungry && !this.caughtRoles.has(a.role) && Math.random() < 0.35;
    if (caught) this.caughtRoles.add(a.role);
    else this.caughtRoles.delete(a.role);
    const back = () => { a.base = {}; a.go(home, 170); };
    this.near = null; this.hungry = false; this.tries++;
    this.play([
      [0, () => { a.see(b.top(), 0.6); b.feel("calm", 2, false); b.see([b.pose.x - b.flip * 90, this.ground - 150], 1.7); }],
      [0.45, () => { a.see(spot, 1.6); a.go(home + a.flip * 14 * k, 60); }],
      [0.95, () => { a.feel("look", 0.8, false); a.base = { roll: 0.62, fx: 7, fy: 7, bout: 0 }; }],
      ...(caught
        ? ([
            [1.2, () => { b.see(a.top(), 1.6); b.feel("grumpy", 1.6); }],
            [1.45, () => { a.base = {}; a.feel("shock", 0.5); }],
            [1.95, () => { back(); a.feel("cool", 1.8); a.see([a.pose.x - a.flip * 80, this.ground - 170], 1.5); }],
            [3.3, () => b.feel("laugh", 1.2)],
            [4.4, () => {}],
          ] as [number, () => void][])
        : ([
            [1.3, () => { this.bites.push({ x: spot[0], up, age: 0, seed: Math.random() * 6 }); this.crumbs(spot); a.bump(0.5); a.feel("happy", 2.6, false); a.base = {}; }],
            [1.45, () => { a.talk(1.7); a.base = { belly: 0.12, blush: 1.5 }; }],
            [1.75, () => { b.see([spot[0], this.ground], 1.2); b.feel("shock", 0.9); }],
            [2.5, () => { b.feel("grumpy", 1.5); back(); a.see(b.top(), 1.2); }],
            [3.1, () => { a.base = {}; a.feel("laugh", 1.3); }],
            [4.1, () => { b.feel("laugh", 1.1); }],
            [5.2, () => {}],
          ] as [number, () => void][])),
    ]);
  }
  private crumbs([x, y]: P2) {
    for (let i = 0; i < 9; i++) add(this.air, { kind: "puff", x: x + (Math.random() - 0.5) * 24, y, vx: (Math.random() - 0.5) * 130, vy: -30 - Math.random() * 90, g: 380, size: 1.6 + Math.random() * 1.6, life: 0.7, col: i % 2 ? "#c98b4b" : "#fff" });
  }
  touch(x: number, y: number) {
    const got = super.touch(x, y);
    // Poked: it tries at once.
    if (got && got.kind === "poke" && this.open && !this.script) this.next = this.t + 0.7;
    return got;
  }
  step(dt: number, idle: number): void {
    super.step(dt, idle);
    // The first bite comes soon after the plates are open. They can't wait long.
    if (this.open && this.hungry && !this.busy && this.next > this.t + 0.5) this.next = this.t + 0.5;
    for (const b of this.bites) b.age += dt;
    if (this.bites.length) this.bites = this.bites.filter((b) => b.age < HEALS);
  }
  get busy() { return super.busy || this.bites.some((b) => b.age < 0.3 || b.age > HEALS - 0.5); }
  draw(g: CanvasRenderingContext2D): void {
    for (const b of this.bites) {
      const grow = Math.min(1, b.age * 9, (HEALS - b.age) * 2.4) * 1.05, way = b.up ? -1 : 1, Y = this.ground;
      // Teeth along a round mouthful, only on the photo it was taken from.
      g.save();
      g.beginPath(); g.rect(b.x - 60, b.up ? Y - 60 : Y - 2, 120, 62); g.clip();
      g.fillStyle = this.paper;
      g.beginPath(); g.ellipse(b.x, Y, 31 * grow, 27 * grow, 0, 0, 7); g.fill();
      for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI; g.beginPath(); g.arc(b.x + Math.cos(a) * 31 * grow, Y + way * Math.sin(a) * 27 * grow, 7.6 * grow, 0, 7); g.fill(); }
      g.restore();
    }
    super.draw(g);
  }
}
