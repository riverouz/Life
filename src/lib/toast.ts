"use client";

import { useSyncExternalStore } from "react";

export interface Toast {
  id: number;
  emoji: string;
  text: string;
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** One toast at a time; a new one replaces the old. */
export function toast(emoji: string, text: string, ms = 2400) {
  current = { id: nextId++, emoji, text };
  clearTimeout(timer);
  timer = setTimeout(dismissToast, ms);
  emit();
}

export function dismissToast() {
  clearTimeout(timer);
  current = null;
  emit();
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
