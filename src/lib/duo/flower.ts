import type { Look } from "./garden";

/** A flower's head round (0,0), about 16 across, as SVG. One drawing for the scene, the album and the printed book. */
const turn = (n: number, one: (a: number, i: number) => string) => Array.from({ length: n }, (_, i) => one((360 / n) * i, i)).join("");
const HEART = "M0 .5C-5.5-3-5.2-8.6-2.3-8.6-.9-8.6 0-7.6 0-6.7 0-7.6.9-8.6 2.3-8.6 5.2-8.6 5.5-3 0 .5Z";

export function headOf({ kind, petals, heart }: Look): string {
  switch (kind) {
    // The four everyday ones.
    case "round": return `${turn(5, (a) => `<circle cy="-4.6" r="3.9" fill="${petals}" transform="rotate(${a})"/>`)}<circle r="3.1" fill="${heart}"/>`;
    case "tulip": return `<path d="M-7-6Q-7 7 0 7T7-6L3.5-2.5 0-7.5-3.5-2.5Z" fill="${petals}"/><path d="M-3-1Q-3 7 0 7T3-1L0-6Z" fill="${heart}" opacity=".55"/>`;
    case "button": return `<circle r="7" fill="${petals}"/><circle r="3" fill="${heart}"/>`;
    case "daisy": return `${turn(4, (a) => `<rect x="-7.8" y="-2.1" width="15.6" height="4.2" rx="2.1" fill="${petals}" transform="rotate(${a / 2})"/>`)}<circle r="3.4" fill="${heart}"/>`;
    // Both agreed: four hearts.
    case "agreed": return `${turn(4, (a) => `<path d="${HEART}" fill="#ff5d4d" transform="rotate(${a + 45})"/>`)}<circle r="2.2" fill="#fff0c4"/>`;
    // A game was finished: a pinwheel in both their colours.
    case "game": return `${turn(6, (a, i) => `<path d="M0 0C-1-5 1-9 6-8.5 7-4.5 4.5-1 0 0Z" fill="${i % 2 ? "#3f7bf6" : "#ffc531"}" transform="rotate(${a})"/>`)}<circle r="2.3" fill="#fff"/>`;
    // Both plates opened: a full flower with a plate's rim.
    case "plates": return `${turn(8, (a) => `<circle cy="-5.7" r="3" fill="${petals === "#ffffff" ? "#ffd1c2" : petals}" transform="rotate(${a})"/>`)}<circle r="5.7" fill="#fff"/><circle r="3.9" fill="${petals === "#ffffff" ? "#ff8a6b" : petals}"/><circle r="1.7" fill="#fff"/>`;
    // A kebab day. It had to exist.
    case "kebab": return `<g transform="rotate(14)"><path d="M0 10V-13" stroke="#c98b4b" stroke-width="1.7" stroke-linecap="round"/><rect x="-3.7" y="3.2" width="7.4" height="4.9" rx="2.4" fill="#8a4a2b"/><circle cy="0.3" r="3.3" fill="#ff5d4d"/><rect x="-3.7" y="-7.3" width="7.4" height="4.9" rx="2.4" fill="#8a4a2b"/><path d="M-3.2-7.8Q0-12.5 3.2-7.8Z" fill="#4fa36b"/></g>`;
  }
}
