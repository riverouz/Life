import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noteHeight, onKeyboardGone } from "./keyboard";

/** A phone 832 tall with a keyboard of 330. */
const H = 832, K = 330;
class View extends EventTarget { width = 384; height = H; to(h: number) { this.height = h; this.dispatchEvent(new Event("resize")); } }
let view: View, gone: ReturnType<typeof vi.fn<() => void>>, stop: () => void;
/** Heights, one every 16 ms, then a rest. */
const go = (...heights: number[]) => { for (const h of heights) { view.to(h); vi.advanceTimersByTime(16); } vi.advanceTimersByTime(1000); };
const watch = () => { stop = onKeyboardGone(view as unknown as VisualViewport, gone); };

beforeEach(() => { vi.useFakeTimers(); view = new View(); gone = vi.fn<() => void>(); noteHeight(view); });
afterEach(() => { stop(); vi.useRealTimers(); });

describe("the keyboard", () => {
  it("coming up is never taken for going away, however the height jumps", () => {
    for (const way of [[H - K], [H - 2 * K, H - K], [H - K - 130, H - K], [H - K, H, H - K], [700, 600, 172, 832, 502]]) {
      watch(); go(...way); expect(gone).not.toHaveBeenCalled(); stop(); view.height = H;
    }
  });
  it("put away is noticed once, at once or in small steps", () => {
    watch(); go(H - K); go(H); expect(gone).toHaveBeenCalledTimes(1); go(H); expect(gone).toHaveBeenCalledTimes(1);
    go(H - K); go(560, 700, H); expect(gone).toHaveBeenCalledTimes(2);
  });
  it("changing its own height is no going away", () => { watch(); go(H - 520); go(H - K); go(H - K + 44); expect(gone).not.toHaveBeenCalled(); });
  it("already up when the box gets the focus", () => { view.height = H - K; watch(); vi.advanceTimersByTime(1000); go(H); expect(gone).toHaveBeenCalledTimes(1); });
  it("tapped again while the old one is still leaving", () => { view.height = H - K; watch(); go(H - 100, H, H - 100, H - K); expect(gone).not.toHaveBeenCalled(); });
  it("one that floats over the page never closes by itself", () => { watch(); go(H - K, H); expect(gone).not.toHaveBeenCalled(); });
});
