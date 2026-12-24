"use client";
import { useEffect } from "react";
import { watchPresses } from "@/lib/grow";
import { watchTouches } from "@/lib/touch";
import { watchMoments } from "./moments";
import { warm } from "./stage";

/** Gets the characters ready, listens for what the two of them do, and gives every button its press. */
export function Alive() {
  useEffect(() => {
    watchMoments();
    watchPresses();
    const letGo = watchTouches();
    const id = setTimeout(warm, 60);
    return () => { clearTimeout(id); letGo(); };
  }, []);
  return null;
}
