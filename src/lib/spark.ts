import { falconReact, type Reaction } from "./mascot";

/**
 * A gold spark arcs from what you just finished up to Saqr, and he reacts when it lands.
 * Only transform and opacity move. With reduced motion, or Saqr out of view, he just reacts.
 */
export function flySpark(from: Element | null | undefined, kind: Reaction) {
  if (typeof window === "undefined") return;
  try {
    launch(from, kind);
  } catch {
    falconReact(kind);
  }
}

function launch(from: Element | null | undefined, kind: Reaction) {
  const to = document.getElementById("saqr");
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!from || !to || still || typeof (to as HTMLElement).animate !== "function") {
    falconReact(kind);
    return;
  }
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (b.bottom < 0 || b.top > window.innerHeight) {
    falconReact(kind);
    return;
  }
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  const bx = b.left + b.width / 2;
  const by = b.top + b.height * 0.55;
  const mx = (ax + bx) / 2 + (bx > ax ? -40 : 40);
  const my = Math.min(ay, by) - 70;
  const s = document.createElement("span");
  s.className = "spark";
  s.setAttribute("aria-hidden", "true");
  document.body.appendChild(s);
  const at = (x: number, y: number, k: number) => `translate(${x - 9}px, ${y - 9}px) scale(${k})`;
  const anim = s.animate(
    [
      { transform: at(ax, ay, 0.4), opacity: 0 },
      { transform: at(ax, ay - 12, 1.3), opacity: 1, offset: 0.15 },
      { transform: at(mx, my, 1), opacity: 1, offset: 0.55 },
      { transform: at(bx, by, 0.5), opacity: 0.9 },
    ],
    { duration: 620, easing: "cubic-bezier(0.45, 0, 0.25, 1)" },
  );
  const land = () => {
    s.remove();
    falconReact(kind);
  };
  anim.onfinish = land;
  anim.oncancel = land;
}
