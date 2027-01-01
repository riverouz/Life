import { holdStill } from "./feel";
import type { Magic } from "./duo/chat";
import type { Role } from "./duo/types";

const INK: Record<Role, string[]> = { bride: ["#ffc531", "#f0a500", "#ff8a6b", "#ffe7a3"], groom: ["#3f7bf6", "#6db8f2", "#ff8a6b", "#a9c6ff"] };
const HEART = "M12 21s-8-5-8-11.200a4.600 4.600 0 0 1 8-3 4.600 4.600 0 0 1 8 3C20 16 12 21 12 21Z";
const STAR = "m12 2 2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.200l-6.100 3.400 1.400-6.800L2.200 9.100l6.900-.8L12 2Z";
const PARTY = ["#ffc531", "#3f7bf6", "#ff5d4d", "#4db380", "#8577f0"];
const NS = "http://www.w3.org/2000/svg";

/** A handful of dots, and a heart or two, thrown out of what was just finished. Gone within the second. `magic` makes it all hearts, stars or paper. */
export function burst(from: Element | null | undefined, role: Role, n = 10, magic?: Magic): void {
  if (!from || holdStill() || document.hidden || !Number.isFinite(n) || n <= 0) return;
  const count = Math.min(48, Math.floor(n));
  const b = from.getBoundingClientRect();
  if (!b.width || b.bottom < 0 || b.top > innerHeight) return;
  const box = document.createElement("div");
  box.className = "f-burst";
  box.setAttribute("aria-hidden", "true");
  box.style.left = `${b.left + b.width / 2}px`;
  box.style.top = `${b.top + b.height / 2}px`;
  // Over a dialog too: that lives in a layer of its own above the page.
  (from.closest("dialog[open]") ?? document.body).append(box);
  const reach = Math.min(64, Math.max(30, b.height)) + count * 1.5;
  const flights = Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * (i + Math.random() * 0.6)) / count, far = reach * (0.65 + Math.random() * 0.5);
    const x = Math.cos(angle) * far, y = Math.sin(angle) * far * 0.9 - reach * 0.35, size = 7 + Math.random() * 6, heart = magic ? magic === "love" : count > 8 && i % 5 === 0, star = magic === "night", paper = magic === "party";
    const dot = document.createElementNS(NS, "svg");
    dot.setAttribute("viewBox", "0 0 24 24");
    const shape = document.createElementNS(NS, heart || star ? "path" : paper ? "rect" : "circle");
    if (heart || star) shape.setAttribute("d", heart ? HEART : STAR);
    else if (paper) for (const [k, v] of [["x", "3"], ["y", "6"], ["width", "18"], ["height", "12"], ["rx", "3"], ["transform", `rotate(${i * 47} 12 12)`]]) shape.setAttribute(k, v);
    else for (const [k, v] of [["cx", "12"], ["cy", "12"], ["r", "11"]]) shape.setAttribute(k, v);
    shape.setAttribute("fill", heart ? "#ff5d4d" : star ? "#ffc531" : paper ? PARTY[i % PARTY.length] : INK[role][i % INK[role].length]);
    dot.append(shape);
    dot.style.width = dot.style.height = `${heart || star || paper ? size * 1.6 : size}px`;
    box.append(dot);
    if (typeof dot.animate !== "function") return null;
    const at = (dx: number, dy: number, k: number) => `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${k})`;
    return dot.animate(
      [{ transform: at(0, 0, 0.2), opacity: 1 }, { transform: at(x, y, 1), opacity: 1, offset: 0.45, easing: "cubic-bezier(0.4, 0, 0.9, 0.6)" }, { transform: at(x * 1.12, y + 26, 0.3), opacity: 0 }],
      { duration: 560 + Math.random() * 220, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)", fill: "both" },
    );
  }).filter((f): f is Animation => f !== null);
  const gone = () => box.remove();
  if (!flights.length) { gone(); return; }
  void Promise.allSettled(flights.map((f) => f.finished)).then(gone);
  setTimeout(gone, 1200);
}
