/**
 * Whether the phone's keyboard was put away while the box to write in still has the focus (Android's back, or the
 * keyboard's own arrow). The page only knows its own height, and that jumps about while the keyboard is on its way:
 * a newer Android first takes the keyboard off twice and then gives half of it back. So only a height that has come
 * to rest says anything, and only the whole page back again means that no keyboard is there.
 */
const REST = 350;
/** More than the bars and rows of suggestions a keyboard shows and hides, less than any keyboard. */
const KEYS = 120;

type View = Pick<VisualViewport, "height" | "width" | "addEventListener" | "removeEventListener">;

/** The tallest this page has been at its width, which is what it is with no keyboard. */
let tall = { width: 0, height: 0 };
export function noteHeight(view: Pick<View, "height" | "width">): void {
  if (Math.abs(view.width - tall.width) > 1) tall = { width: view.width, height: view.height };
  else tall.height = Math.max(tall.height, view.height);
}

/** Watches from the moment a box gets the focus. `gone` is called once the keyboard was up, at rest, and then away, at rest. */
export function onKeyboardGone(view: View, gone: () => void): () => void {
  let up = false;
  let timer: ReturnType<typeof setTimeout>;
  const rested = () => {
    noteHeight(view);
    if (view.height < tall.height - KEYS) up = true;
    else if (up) { up = false; gone(); }
  };
  const moved = () => { clearTimeout(timer); timer = setTimeout(rested, REST); };
  moved();
  view.addEventListener("resize", moved);
  return () => { clearTimeout(timer); view.removeEventListener("resize", moved); };
}
