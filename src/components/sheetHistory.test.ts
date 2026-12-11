import { describe, expect, it, vi } from "vitest";

// A tiny stand-in for the browser's history: back() pops one entry and fires popstate a tick later.
function fakeWindow() {
  const target = new EventTarget();
  const stack: unknown[] = [{ __NA: true }];
  let i = 0;
  const history = {
    get state() {
      return stack[i];
    },
    pushState(s: unknown) {
      stack.splice(i + 1);
      stack.push(s);
      i++;
    },
    back() {
      setTimeout(() => {
        if (i === 0) return;
        i--;
        target.dispatchEvent(new Event("popstate"));
      }, 0);
    },
  };
  return Object.assign(target, { history, depth: () => i });
}

describe("sheets and the back button", () => {
  it("leaving a sheet takes its entry off before navigating", async () => {
    const w = Object.assign(fakeWindow(), { setTimeout });
    vi.stubGlobal("window", w);
    vi.resetModules();
    const { leaveSheet } = await import("./ui");
    w.history.pushState({ __NA: true, lifeSheet: 1 });
    expect(w.depth()).toBe(1);
    const go = vi.fn();
    leaveSheet(go);
    leaveSheet(go); // a second call while the first back is pending doesn't go back twice
    expect(go).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 10));
    expect(w.depth()).toBe(0);
    expect(go).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
  it("with no sheet entry it just goes", async () => {
    const w = Object.assign(fakeWindow(), { setTimeout });
    vi.stubGlobal("window", w);
    vi.resetModules();
    const { leaveSheet } = await import("./ui");
    const go = vi.fn();
    leaveSheet(go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(w.depth()).toBe(0);
    vi.unstubAllGlobals();
  });
});
