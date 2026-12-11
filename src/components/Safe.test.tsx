import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { Safe } from "./Safe";

function Boom(): never {
  throw new Error("boom");
}

describe("Safe", () => {
  it("shows the card when it works", () => {
    expect(renderToString(<Safe><p>hello</p></Safe>)).toContain("hello");
  });

  it("knows to hide a card that throws", () => {
    expect(Safe.getDerivedStateFromError()).toEqual({ failed: true });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    new Safe({ name: "x", children: <Boom /> }).componentDidCatch(new Error("boom"));
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
