"use client";

import { usePrefs } from "@/lib/hooks";
import { Bean, type Face } from "../us/Bean";

export type FalconMood = "idle" | "happy" | "cheer" | "sleepy" | "proud" | "worried" | "focus";
export type FalconOutfit = "none" | "groom";
export type FalconHat = "none" | "shades" | "shemagh" | "crown";

const FACE: Record<FalconMood, Face> = { idle: "calm", happy: "happy", cheer: "laugh", sleepy: "sleep", proud: "strong", worried: "sad", focus: "look" };

/** The reader's own character on the older pages. (The name is a leftover from two mascots ago.) */
export function Falcon({ mood = "idle", size = 112, className = "", hop = 0, hat = "none" }: { mood?: FalconMood; outfit?: FalconOutfit; size?: number; className?: string; hop?: number; hat?: FalconHat }) {
  const { role } = usePrefs();
  return (
    <span className={`falcon ${className}`} style={{ display: "inline-grid", placeItems: "end center", width: size, height: size }}>
      <Bean role={role} face={hat === "shades" ? "cool" : FACE[mood]} size={size * 0.8} touch act={hop ? { key: hop, do: "cheer" } : undefined} />
    </span>
  );
}
