export type ThemePref = "system" | "light" | "dark";

// A new key: the dark glass look opens for everyone once (Dec 20); light stays one tap away in Settings.
const KEY = "theme-v3";
/** Browser bar colours: they follow the app's theme, not the phone's. */
const DARK_BAR = "#140f30";
const LIGHT_BAR = "#f3f5fa";

/** Runs in <head> before first paint, so there's no light flash at night. */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${KEY}")||"dark";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light");var r=localStorage.getItem("life-role");if(r==="bride"||r==="groom")document.documentElement.setAttribute("data-role",r);document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.removeAttribute("media");m.setAttribute("content",d?"${DARK_BAR}":"${LIGHT_BAR}")})}catch(e){}})()`;

export function getThemePref(): ThemePref {
  try {
    return (localStorage.getItem(KEY) as ThemePref) || "dark";
  } catch {
    return "system";
  }
}

export function applyTheme(pref: ThemePref = getThemePref()) {
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.removeAttribute("media");
    m.setAttribute("content", dark ? DARK_BAR : LIGHT_BAR);
  });
}

export function setThemePref(pref: ThemePref) {
  try {
    localStorage.setItem(KEY, pref);
  } catch {}
  applyTheme(pref);
}
