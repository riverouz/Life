import { afterEach, describe, expect, it, vi } from "vitest";
import { addLayer, closeAll, goBack, layerCount, whereBack, type Layer } from "./back";

describe("where back leads", () => {
  const go = (...paths: string[]) => whereBack(paths, paths.length - 1);
  it("leaves only from home", () => {
    expect(go("/")).toBe("leave");
    expect(go("/", "/chat", "/")).toBe("leave");
  });
  it("goes home from a main tab, whatever came before", () => {
    expect(go("/", "/chat")).toBe(0);
    expect(go("/", "/chat", "/play", "/me")).toBe(0);
    expect(go("/", "/me", "/settings", "/chat")).toBe(0);
    expect(go("/", "/chat", "/", "/me")).toBe(2);
    expect(go("/chat")).toBe("home");
  });
  it("goes to the page before from the others, and never to the same one twice", () => {
    expect(go("/", "/me", "/settings")).toBe(1);
    expect(go("/", "/me", "/journey", "/plan")).toBe(2);
    expect(go("/", "/me", "/settings", "/settings")).toBe(1);
    expect(go("/settings")).toBe("home");
  });
});

describe("what's open", () => {
  const offs: (() => void)[] = [];
  const open = (within: Layer | null = null, layer: Layer = { within }) => {
    const close = vi.fn();
    offs.push(addLayer(layer, close));
    return { layer, close };
  };
  afterEach(() => offs.splice(0).forEach((f) => f()));

  it("closes the newest first, once per step", () => {
    const [a, b] = [open(), open()];
    expect(goBack()).toBe(true);
    expect(goBack()).toBe(true);
    expect(b.close).toHaveBeenCalledTimes(1);
    expect(a.close).not.toHaveBeenCalled();
    offs.pop()!();
    goBack();
    expect(a.close).toHaveBeenCalledTimes(1);
  });
  it("keeps something inside a screen on top of it, even when it registers first", () => {
    const around: Layer = { within: null };
    const inner = open(around);
    const outer = open(null, around);
    goBack();
    expect(inner.close).toHaveBeenCalled();
    expect(outer.close).not.toHaveBeenCalled();
  });
  it("closes everything for a notification", () => {
    const all = [open(), open()];
    const inner = open(all[1].layer);
    closeAll();
    all.forEach((l) => expect(l.close).toHaveBeenCalledTimes(1));
    expect(inner.close).not.toHaveBeenCalled();
    expect(layerCount()).toBe(3);
  });
});
