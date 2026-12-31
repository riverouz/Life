import type { ShareResult } from "./shareCard";

/** The Android app's own way to hand a file to other apps, piece by piece so a large one gets through. */
type FilePlugin = { shareFile?: (d: { name: string; mime: string; data: string; first: boolean; last: boolean; save?: boolean }) => Promise<void> };
const cap = () => (typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> } }).Capacitor);
const inApp = () => !!cap()?.isNativePlatform?.();
const plugin = () => (cap()?.isPluginAvailable?.("LifeWidget") ? (cap()?.Plugins?.LifeWidget as FilePlugin | undefined) : undefined);
/** Older installs of the app have no way to save a file. A browser always does. */
export const canSaveFile = () => !inApp() || !!plugin()?.shareFile;

const PIECE = 384 * 1024; // a multiple of 3, so the pieces join into one base64 text
const base64 = (b: Blob) => new Promise<string>((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(String(r.result).split(",")[1] ?? "");
  r.onerror = () => fail(r.error);
  r.readAsDataURL(b);
});

export async function saveFile(file: Blob, name: string): Promise<ShareResult> {
  if (inApp()) {
    const p = plugin();
    if (!p?.shareFile) return "failed";
    try {
      let at = 0;
      do {
        const end = Math.min(file.size, at + PIECE);
        await p.shareFile({
          name,
          mime: file.type,
          data: file.size > 0 ? await base64(file.slice(at, end)) : "",
          first: at === 0,
          last: end >= file.size,
        });
        at += PIECE;
      } while (at < file.size);
      return "shared";
    } catch {
      return "failed";
    }
  }
  const it = new File([file], name, { type: file.type });
  if (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [it] })) {
    try {
      await navigator.share({ files: [it] });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(it), a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body?.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "saved";
}
