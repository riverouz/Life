"use client";
import { useEffect } from "react";
import { watchPresses } from "@/lib/grow";
import { watchMoments } from "./moments";
import { warm } from "./stage";

/** Gets the characters ready, and listens for what the two of them do. */
export function Alive() {
  useEffect(() => {
    watchMoments();
    watchPresses();
    const id = setTimeout(warm, 60);
    return () => clearTimeout(id);
  }, []);
  return null;
}
