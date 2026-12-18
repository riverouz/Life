"use client";

/**
 * A number, shown as it is. It used to roll up like a film counter on every screen;
 * with several rolling at once the app felt busy, so now numbers just sit still.
 * The props stay so the callers don't change.
 */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number; from?: number; ms?: number; delay?: number }) {
  return <span className="tabular">{value.toFixed(decimals)}</span>;
}
