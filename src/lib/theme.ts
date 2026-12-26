export type ThemePref = "system" | "light" | "dark" | "amoled";
export type DensityPref = "compact" | "cozy" | "large";

// A new key: Little us opens in its light colours for everyone once; dark stays one tap away in Settings.
const KEY = "theme-v4";
const DENSITY_KEY = "life-density";
/** Browser bar colours: they follow the app's theme, not the phone's. */
const DARK_BAR = "#25316a";
const AMOLED_BAR = "#000000";
const LIGHT_BAR = "#d8ecfb";

/**
 * How much the phone enlarges text. Android's app window grows type but not the boxes around
 * it, so the shared screens need the number to keep big type inside them.
 */
export const TEXT_SCALE_SCRIPT = `(function(){try{var h=document.documentElement,d=document.createElement("div");d.style.cssText="position:absolute;visibility:hidden;font-size:100px;line-height:1";d.textContent="x";h.appendChild(d);var z=d.offsetHeight/100;h.removeChild(d);if(z>1.02&&z<5)h.style.setProperty("--tz",z.toFixed(2))}catch(e){}})()`;

/** A sample phone on /lab.html is set up by the page around it, before anything else here runs. Everywhere else this does nothing. */
export const LAB_SCRIPT = `(function(){try{if(name.slice(0,9)==="life-lab:"&&parent!==window)parent.labPhone(window)}catch(e){}})()`;

/** Runs in <head> before first paint, so there's no light flash at night. */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${KEY}")||"light";var a=p==="amoled";var d=a||p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",a?"amoled":d?"dark":"light");var dn=localStorage.getItem("${DENSITY_KEY}");if(dn==="compact"||dn==="large")document.documentElement.setAttribute("data-density",dn);var r=localStorage.getItem("life-role");if(r==="bride"||r==="groom")document.documentElement.setAttribute("data-role",r);if(localStorage.getItem("life-moves")!=="0")document.documentElement.setAttribute("data-moves","");if(localStorage.getItem("peas-still")==="1")document.documentElement.setAttribute("data-peas-still","");document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.removeAttribute("media");m.setAttribute("content",a?"${AMOLED_BAR}":d?"${DARK_BAR}":"${LIGHT_BAR}")})}catch(e){}})()`;

/**
 * The hello plays once per start, only on the way to Home: a tapped notification goes straight where it leads.
 * Whatever happens to the app's own code, it is gone after 2.6 seconds.
 */
export const HELLO_SCRIPT = `(function(){try{var h=document.documentElement,k="life-hello";if(location.pathname!=="/"||location.search||sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1");h.setAttribute("data-hello","");setTimeout(function(){h.removeAttribute("data-hello")},2600)}catch(e){}})()`;

export function getThemePref(): ThemePref {
  try {
    return (localStorage.getItem(KEY) as ThemePref) || "light";
  } catch {
    return "system";
  }
}

export function applyTheme(pref: ThemePref = getThemePref()) {
  const amoled = pref === "amoled";
  const dark = amoled || pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", amoled ? "amoled" : dark ? "dark" : "light");
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.removeAttribute("media");
    m.setAttribute("content", amoled ? AMOLED_BAR : dark ? DARK_BAR : LIGHT_BAR);
  });
}

export function setThemePref(pref: ThemePref) {
  try {
    localStorage.setItem(KEY, pref);
  } catch {}
  applyTheme(pref);
}

export function getDensityPref(): DensityPref {
  try {
    const v = localStorage.getItem(DENSITY_KEY);
    return v === "compact" || v === "large" ? v : "cozy";
  } catch {
    return "cozy";
  }
}

export function applyDensity(pref: DensityPref = getDensityPref()) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-density", pref);
}

export function setDensityPref(pref: DensityPref) {
  try {
    localStorage.setItem(DENSITY_KEY, pref);
  } catch {}
  applyDensity(pref);
}
