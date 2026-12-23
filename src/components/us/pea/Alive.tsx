"use client";
import { useEffect } from "react";
import { watchMoments } from "./moments";
import { warm } from "./stage";

/** Gets the characters ready, and listens for what the two of them do. */
export function Alive() {
  useEffect(() => {
    watchMoments();
    const id = setTimeout(warm, 60);
    return () => clearTimeout(id);
  }, []);
  return null;
}
