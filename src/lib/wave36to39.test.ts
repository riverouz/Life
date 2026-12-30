import { describe, expect, it } from "vitest";
import { nextTabId } from "@/components/Segments";
import { isEditableTarget } from "@/components/UndoBar";
import { normalizePairCode } from "@/components/us/First";

describe("Waves 36-39 helpers", () => {
  it("normalizes pair codes across Western, Arabic-Indic, and Persian digits", () => {
    expect(normalizePairCode("ab-cd \u0664\u0668\u0662\u0667")).toBe("ABCD4827");
    expect(normalizePairCode("\u06F1\u06F2\u06F3\u06F4-wxyz")).toBe("1234WXYZ");
    expect(normalizePairCode("abcd-efgh-99")).toBe("ABCDEFGH");
  });

  it("navigates tabs with RTL awareness and Home/End wrapping", () => {
    const ids = ["a", "b", "c"] as const;
    expect(nextTabId(ids, "a", "ArrowRight", false)).toBe("b");
    expect(nextTabId(ids, "a", "ArrowLeft", false)).toBe("c");
    expect(nextTabId(ids, "a", "ArrowLeft", true)).toBe("b");
    expect(nextTabId(ids, "a", "ArrowRight", true)).toBe("c");
    expect(nextTabId(ids, "b", "Home", false)).toBe("a");
    expect(nextTabId(ids, "a", "Home", false)).toBeNull();
    expect(nextTabId(ids, "b", "End", false)).toBe("c");
    expect(nextTabId(ids, "c", "End", false)).toBeNull();
    expect(nextTabId(["only"], "only", "ArrowRight", false)).toBeNull();
    expect(nextTabId(ids, "b", "Enter", false)).toBeNull();
  });

  it("detects editable targets safely for global Undo shortcuts", () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget({ tagName: "DIV" } as unknown as EventTarget)).toBe(false);
    expect(isEditableTarget({ tagName: "input" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
  });
});
