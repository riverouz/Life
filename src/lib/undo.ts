"use client";

import { useSyncExternalStore } from "react";

export interface UndoOffer {
  id: number;
  label: string;
  undo: () => Promise<void>;
}

let current: UndoOffer | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const HOLD_MS = 6000;

/** Remember the last log so one tap can take it back. A new log replaces it. */
export function offerUndo(label: string, undo: () => Promise<void>) {
  current = { id: nextId++, label, undo };
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, HOLD_MS);
  emit();
}

export function undoNow(): UndoOffer | null {
  return current;
}

export async function runUndo() {
  const item = current;
  clearTimeout(timer);
  current = null;
  emit();
  if (item) await item.undo();
}

export function useUndo(): UndoOffer | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
