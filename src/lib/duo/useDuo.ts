"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { photoUrl, peekDuo, startDuo, subscribeDuo, type State } from "./store";

const server = peekDuo();
export function useDuo(): State {
  useEffect(startDuo, []);
  return useSyncExternalStore(subscribeDuo, peekDuo, () => server);
}
export function usePhoto(path: string | null | undefined): string | null {
  const [got, setGot] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!path) return;
    let on = true;
    void photoUrl(path).then((url) => on && setGot({ path, url }));
    return () => {
      on = false;
    };
  }, [path]);
  return got && got.path === path ? got.url : null;
}
