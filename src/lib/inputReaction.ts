import { moment } from "@/components/us/pea/moments";
import type { Moment } from "@/components/us/pea/shows";
import type { Role } from "@/lib/duo/types";

export type InputKind = "water" | "habit" | "meal" | "drink" | "sleep" | "nap" | "mood" | "energy" | "weight" | "workout" | "flow";
export type InputEvent = { kind: InputKind; combo: number; milestone?: boolean; face?: string };

type Listener = (ev: InputEvent) => void;
const listeners = new Set<Listener>();
let comboDay = "";
const loggedKinds = new Set<string>();

/** Reset session flow combo state (useful on day rollover and in tests). */
export function resetInputFlow(day = ""): void {
  comboDay = day;
  loggedKinds.clear();
}

export function getFlowCount(day?: string): number {
  if (day && comboDay && comboDay !== day) return 0;
  return loggedKinds.size;
}

export function onInput(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Emits a local logging reaction: updates the Daily Flow Combo counter,
 * triggers a matching Pea moment on the hero, and notifies UI subscribers.
 */
export function emitInput(
  kind: Exclude<InputKind, "flow">,
  opts?: { day?: string; role?: Role; goalHit?: boolean; face?: string },
): InputEvent {
  if (opts?.day && opts.day !== comboDay) {
    comboDay = opts.day;
    loggedKinds.clear();
  }
  const before = loggedKinds.size;
  loggedKinds.add(kind);
  const combo = loggedKinds.size;
  const milestone = combo > before && (combo === 3 || combo === 5);

  const peaMoment: Moment = opts?.goalHit
    ? "party"
    : kind === "meal" || kind === "drink"
      ? "plate"
      : kind === "habit" || kind === "workout"
        ? "goal"
        : kind === "water"
          ? "open"
          : "here";

  try {
    moment(peaMoment, opts?.role);
  } catch {}

  const ev: InputEvent = { kind, combo, milestone, face: opts?.face };
  listeners.forEach((fn) => fn(ev));

  if (milestone) {
    const flowEv: InputEvent = { kind: "flow", combo, milestone: true };
    listeners.forEach((fn) => fn(flowEv));
  }
  return ev;
}
