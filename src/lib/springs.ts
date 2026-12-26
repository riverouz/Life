/**
 * Calibrated 3-tier spring timing curves for Tactile Paper-Craft motion.
 * Falls back cleanly to cubic-bezier when linear() is unsupported.
 */
const hasLinear = () =>
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("transition-timing-function", "linear(0, 1)");

export const SPRING_SNAPPY_FALLBACK = "cubic-bezier(0.22, 1.25, 0.4, 1)";
export const SPRING_SNAPPY_LINEAR =
  "linear(0, 0.35 12%, 0.85 28%, 1.04 44%, 1.01 66%, 0.996 84%, 1)";

export const SPRING_BOUNCY_FALLBACK = "cubic-bezier(0.28, 1.52, 0.45, 1)";
export const SPRING_BOUNCY_LINEAR =
  "linear(0, 0.32 7%, 0.86 17%, 1.12 30%, 1.05 46%, 0.985 60%, 1.006 78%, 1)";

export const SPRING_GENTLE = "cubic-bezier(0.22, 1, 0.36, 1)";

export const SPRING_SNAPPY = () => (hasLinear() ? SPRING_SNAPPY_LINEAR : SPRING_SNAPPY_FALLBACK);
export const SPRING_BOUNCY = () => (hasLinear() ? SPRING_BOUNCY_LINEAR : SPRING_BOUNCY_FALLBACK);
