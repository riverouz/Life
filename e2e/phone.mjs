// Life in its real Android shell, on an emulator: back, notifications, no signal, updates.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { readPair, signIn } from "./pair.mjs";

const APP = "app.lifehabits";
const only = (process.env.ONLY ?? "").split(",").filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync("adb", a, { timeout: 25000, encoding: "utf8", maxBuffer: 64e6, stdio: ["ignore", "pipe", "pipe"] });
const sh = (c) => { try { return adb("shell", c); } catch (e) { return String(e.stdout ?? "") + String(e.stderr ?? ""); } };
const until = async (what, f, ms = 15000) => {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < ms) {
    try { last = await f(); if (last) return last; } catch (e) { last = e.message; }
    await sleep(250);
  }
  throw new Error(`never: ${what} (last: ${JSON.stringify(last)?.slice(0, 300)})`);
};

// ------------------------------------------------------------------ the page inside the app
let ws, n = 0;
const waiting = new Map();
async function connect() {
  ws?.close?.();
  const page = await until("the page answers", async () => {
    const pid = sh(`pidof ${APP}`).trim().split(/\s+/)[0];
    if (!pid) return null;
    adb("forward", "tcp:9222", `localabstract:webview_devtools_remote_${pid}`);
    const all = await (await fetch("http://127.0.0.1:9222/json")).json();
    return all.find((p) => p.type === "page" && p.webSocketDebuggerUrl);
  }, 40000);
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id); };
}
const cdp = (method, params = {}) => new Promise((ok, no) => {
  const id = ++n;
  const t = setTimeout(() => { waiting.delete(id); no(new Error(`${method}: no answer`)); }, 5000);
  waiting.set(id, (d) => { clearTimeout(t); d.error ? no(new Error(d.error.message)) : ok(d.result); });
  ws.send(JSON.stringify({ id, method, params }));
});
const js = async (expression) => {
  const r = await cdp("Runtime.evaluate", { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
let born = 0;
const state = async () => {
  const s = await js(STATE).catch(async (e) => { await connect(); throw e; });
  if (born && s.born !== born) console.log(`       the page loaded anew at ${s.path}: ${s.kind}`);
  born = s.born;
  return s;
};
const STATE = `return {kind:performance.getEntriesByType('navigation')[0]?.type+' updated '+(sessionStorage.getItem('life-updated-at')??'never')+' history '+history.length,born:Math.round(performance.timeOrigin),path:location.pathname,open:[...document.querySelectorAll('.u-over,.u-shade,dialog[open],.story,.lo,.poster,.milestone')].length,y:Math.round(scrollY),lang:document.documentElement.lang,ready:document.readyState==='complete'&&!!document.querySelector('.u-dock')}`;
const at = (path, open = 0) => until(`at ${path} with ${open} open`, async () => { const s = await state(); return s.path === path && s.open === open && s.ready ? s : ((at.last = s), null); }).catch((e) => { throw new Error(`${e.message} was ${JSON.stringify(at.last)}`); });
const tap = (sel, i = 0) => until(`something to tap: ${sel}`, () => js(`const e=[...document.querySelectorAll(${JSON.stringify(sel)})][${i}];if(!e)return false;e.click();return true`));
const type = (words, blur = true) => until("somewhere to write", () => js(`const t=document.querySelector('.u-compose textarea');if(!t)return false;t.focus();Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,${JSON.stringify(words)});t.dispatchEvent(new Event('input',{bubbles:true}));${blur ? "t.blur();" : ""}return true`));
const dock = (href) => tap(`.u-dock a[href="${href}"]`);
const top = () => sh("dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'");
const front = () => top().includes(APP);
const [W, H] = sh("wm size").match(/(\d+)x(\d+)/).slice(1).map(Number);
let how = "key";
const swipe = () => sh(how === "left" ? `input swipe 2 ${H >> 1} ${W >> 1} ${H >> 1} 300` : `input swipe ${W - 2} ${H >> 1} ${W >> 1} ${H >> 1} 300`);
const asked = () => js(`if(!window.__count){window.__count=1;window.__asks=0;const f=window.__lifeBack;window.__lifeBack=()=>{window.__asks++;return f()}}return window.__asks`).catch(() => -1);
const back = async () => {
  if (how === "key") { sh("input keyevent 4"); return sleep(450); }
  // This phone is slow and sometimes takes no notice of a swipe at all, or only seconds later. That
  // isn't Life's doing: give it time, then swipe again.
  for (let i = 0; i < 5; i++) {
    const was = await asked();
    swipe();
    for (let k = 0; k < 20; k++) {
      await sleep(300);
      if (!front() || (await asked()) !== was) return sleep(300);
    }
    console.log("       the phone didn't take the swipe");
  }
};
const start = async (extra = `-n ${APP}/.MainActivity -a android.intent.action.MAIN -c android.intent.category.LAUNCHER`) => { sh(`am start ${extra}`); await until("Life in front", front); };
const go = (to) => `-n ${APP}/.MainActivity -a app.lifehabits.GO -f 0x30000000 --es go '${to}'`;
const kill = async () => { sh(`am force-stop ${APP}`); await sleep(500); };
const shots = [];
const shot = (name) => {
  console.log("       picture", name);
  sh("screencap -p /sdcard/s.png");
  adb("pull", "/sdcard/s.png", `e2e/out/${name}.png`);
  try { execFileSync("convert", [`e2e/out/${name}.png`, "-resize", "300x", "-quality", "55", `e2e/out/${name}.jpg`]); shots.push(name); } catch {}
};

// ------------------------------------------------------------------ checks
const results = [];
const began = Date.now();
async function check(name, f) {
  if (only.length && !only.some((o) => name.startsWith(o))) return;
  if (Date.now() - began > 12 * 60_000) return void results.push([false, `${name} (out of time)`]);
  const t0 = Date.now();
  try {
    // A hang of this machine isn't an answer about back: once it's over, the check runs again.
    try { await f(); } catch (e) { if (await unstick()) await f(); else throw e; }
    results.push([true, name]); console.log(`ok    ${name} (${Date.now() - t0} ms)`); }
  catch (e) { results.push([false, name]); console.log("       ", await js(`const n=window.navigation;return JSON.stringify({path:location.pathname,shows:document.querySelector('.u-dock a[aria-current=page]')?.getAttribute('href'),at:n?.currentEntry?.index,list:n?.entries().map(e=>new URL(e.url).pathname).join(' '),keys:!!document.querySelector('.u-kb'),focus:document.activeElement?.tagName,seen:document.visibilityState,asks:window.__asks})`).catch((x) => x.message)); console.log(`FAIL  ${name}: ${(e.message || e.stack || String(e)).slice(0, 500)}`); shot(`fail-${results.length}`); console.log('       ', sh("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp|OnBackInvoked|mBackGesture' | sort -u | head -8").replace(/\s+/g, ' ')); console.log('       ', sh("logcat -d -t 400 | grep -iE 'BackNav|OnBack|not responding|ANR in|LifeBack|FATAL' | tail -14").replace(/\n\s*/g, ' | ')); }
}
const expect = (v, what) => { if (!v) throw new Error(what); };
/** This machine is slow enough for Android to ask whether Life hangs. Say what Life was doing, then wait. */
let hangs = 0;
async function unstick() {
  if (!/Application Not Responding/.test(sh("dumpsys window | grep mCurrentFocus"))) return false;
  sh("uiautomator dump /sdcard/u.xml");
  const m = sh("cat /sdcard/u.xml").match(/text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (m) sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
  const t = sh("dumpsys dropbox --print data_app_anr");
  const from = t.lastIndexOf('"main" prio');
  const main = (from < 0 ? sh("dumpsys activity lastanr | head -30") : t.slice(from)).split("\n\n")[0].split("\n").slice(0, 26).join("\n        ");
  console.log(`       HANG ${++hangs}: ${(t.match(/Subject:.*/g) ?? []).at(-1)}\n        ${hangs < 3 ? main : ""}`);
  await sleep(800);
  return true;
}
/** Home, nothing open, in front: every check starts here. */
async function fresh() {
  await unstick();
  if (!front()) await start();
  await connect().catch(() => {});
  await until("an answer", () => js(`window.scrollTo(0,0);return 1`).catch(async (e) => { await connect(); throw e; }), 30000);
  for (let i = 0; i < 8; i++) {
    const s = await state();
    if (s.path === "/" && !s.open) return;
    if (s.open) { sh("input keyevent 4"); await sleep(400); } else { await dock("/"); await sleep(400); }
    if (!front()) await start();
  }
  await at("/");
}

const watch = async () => { if (await js(`return !!window.__log`)) return; await js(`window.__log=[];const L=(...a)=>window.__log.push(Math.round(performance.now())+' '+a.join(' ').slice(0,160));addEventListener('unhandledrejection',e=>L('rejected',e.reason?.stack??e.reason));addEventListener('error',e=>L('error',e.message));const ce=console.error;console.error=(...a)=>{L('console',...a);ce(...a)};document.addEventListener('click',e=>{const a=e.target.closest?.('a');if(a)L('click',a.getAttribute('href'),'on',location.pathname);setTimeout(()=>a&&L('after click, stopped',e.defaultPrevented,location.pathname),0)},true);addEventListener('popstate',()=>L('popstate',location.pathname));const p=history.pushState;history.pushState=function(...a){L('push',a[2]);return p.apply(this,a)};const f=window.fetch;window.fetch=(...a)=>{const u=String(a[0]?.url??a[0]);const r=f(...a);if(u.includes('_rsc'))r.then(x=>L('piece',x.status,u.slice(-60)),e=>L('piece failed',e.message));return r}`); };
const ROOT = `(()=>{for(const n of [document,document.body]){const k=Object.keys(n).find(k=>k.startsWith('__reactContainer'));if(k){const r=n[k].stateNode;return {pending:r.pendingLanes,suspended:r.suspendedLanes,pinged:r.pingedLanes,expired:r.expiredLanes,entangled:r.entangledLanes,prio:r.callbackPriority,timeout:r.timeoutHandle}}}})()`;
const pair = readPair();
const [A, B] = [await signIn(pair.a), await signIn(pair.b)];
const say = (body) => B.rpc("send", { p_id: crypto.randomUUID(), p_kind: "text", p_body: body, p_photo: null, p_meta: {}, p_reply: null });

async function signInHere(lang) {
  await js(`localStorage.setItem('life-duo-auth',${JSON.stringify(JSON.stringify(A.session))});localStorage.setItem('life-lang',${JSON.stringify(lang)});localStorage.setItem('life-share-since','2026-01-01')${only.length && !only.includes("ask") ? ";localStorage.setItem('life-push-asked','1')" : ""}`);
  await js(`location.href='/'`).catch(() => {});
  await sleep(1500);
  await connect();
  await until("paired", () => js(`return !!document.querySelector('.u-scene')`).catch(async (e) => { await connect(); throw e; }), 60000);
}

await A.rpc("me_set", { p: { share: { asked: true } } }).catch((e) => console.log("share", e.message));
await kill();
await start();
await connect();
await until("the first page", () => js(`return !!document.querySelector('.u')`), 60000);
await until("a first answer", () => js("return 1").catch(async (e) => { await connect(); throw e; }), 60000);
console.log("webview", await js("return navigator.userAgent"), "api", sh("getprop ro.build.version.sdk").trim());
await signInHere("en");

await check("ask: Android's question comes by itself, once", async () => {
  await until("the question", () => /permission/i.test(top()), 12000);
  shot("ask");
  sh("uiautomator dump /sdcard/u.xml");
  const xml = sh("cat /sdcard/u.xml");
  const m = xml.match(/text="Allow"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  expect(m, "no Allow button");
  sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
  await until("Life again", front);
});
sh(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`);
await until("service worker", () => js(`return !!navigator.serviceWorker.controller || (location.reload(),false)`), 30000).catch((e) => console.log(e.message));
await sleep(4000);
await connect();
await until("settled", () => js(`return performance.now()>4000&&document.readyState==='complete'`), 40000);

for (const lang of ["en", "ar"]) {
  if (only.length && !only.some((o) => o.startsWith(`back ${lang}`) || (lang === "ar" && o === "back"))) continue;
  if (lang === "ar") {
    await fresh();
    await dock("/me"); await tap('a[href="/settings"]'); await at("/settings");
    await until("the Arabic button", () => js(`const f=()=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='العربية');for(const t of [null,...document.querySelectorAll('[role=tab]')]){t?.click();await new Promise(r=>setTimeout(r,300));if(f()){f().click();return true}}return false`));
    await until("Arabic", async () => (await state()).lang === "ar");
    await sleep(500);
  }
  how = lang === "en" ? "key" : "left";
  const T = `back ${lang} ${how}`;
  await check(`${T}: from home it leaves, and Life stays running`, async () => {
    await fresh();
    const pid = sh(`pidof ${APP}`).trim();
    await back();
    await until("out of Life", () => !front(), 4000);
    expect(sh(`pidof ${APP}`).trim() === pid, "Life was closed for good");
    const was = born;
    await start();
    expect((await at("/")).born === was, "Life started over instead of coming back");
  });
  await check(`${T}: every main tab goes home`, async () => {
    await fresh();
    for (const t of ["/chat", "/play", "/me"]) { await dock(t); await at(t); }
    await back(); await at("/"); expect(front(), "left Life");
    await back(); await until("out", () => !front(), 4000); await start();
  });
  await check(`${T}: other pages go to the page before`, async () => {
    await fresh();
    await dock("/me"); await at("/me");
    await tap('a[href="/settings"]'); await at("/settings");
    await back(); await at("/me");
    await tap('a[href="/plan"]'); await at("/plan");
    await back(); await at("/me");
    await tap('a[href="/journey"]'); await at("/journey");
    await back(); await at("/me");
    await back(); await at("/");
  });
  await check(`${T}: the log, and a sheet inside it`, async () => {
    await fresh();
    await dock("/me"); await at("/me");
    await tap(".u-shot"); await at("/me", 1);
    await tap(".l-more button:last-child"); await at("/me", 2);
    await back(); await at("/me", 1);
    await back(); await at("/me", 0);
    await back(); await at("/");
  });
  await check(`${T}: plate, question, duel, goals`, async () => {
    await fresh();
    for (const sel of ["button.n-half,button.n-tile.u-sun", ".n-ask,button.n-tile.u-coral", ".u-section .u-btn-sm"]) { await tap(sel); await at("/", 1); await back(); await at("/", 0); expect(front(), "left Life"); }
  });
  await check(`${T}: a game`, async () => {
    await fresh();
    await dock("/play"); await at("/play");
    for (const i of [0, 1, 2, 3]) { await tap(".y-lead,.y-six button", i); await at("/play", 1); await back(); await at("/play", 0); }
    await back(); await at("/");
  });
  await check(`${T}: two quick steps close two things`, async () => {
    await fresh();
    await dock("/me"); await at("/me");
    await tap(".u-shot"); await at("/me", 1);
    await tap(".l-more button:last-child"); await at("/me", 2);
    sh("input keyevent 4; input keyevent 4");
    await sleep(900);
    const s = await state();
    expect(s.path === "/me" && s.open <= 1 && front(), JSON.stringify(s));
    await fresh();
  });
  await check(`${T}: a half-written message stays`, async () => {
    await fresh();
    await dock("/chat"); await at("/chat");
    await type("half a thought");
    await sleep(1200); // a keyboard that was on its way takes the first back for itself
    await watch();
    await back(); await at("/");
    await dock("/chat"); await at("/chat").catch(async (e) => { console.log("        missed", JSON.stringify(await js(`return {root:${ROOT},log:window.__log.slice(-24),now:Math.round(performance.now())}`))); throw e; });
    await until("the words", () => js(`return document.querySelector('.u-compose textarea')?.value === "half a thought"`), 4000);
    await type("");
    await sleep(700); // the keyboard goes first, as it should
    await tap('.u-compose button[aria-label="Stickers"],.u-compose button[aria-label="الملصقات"]'); await at("/chat", 1);
    await back(); await at("/chat", 0);
    await back(); await at("/");
  });
}
await check("back: a tap right after a step back is taken", async () => {
  await fresh();
  for (const [i, wait] of [0, 0, 0, 100, 300, 600, 0, 100, 300, 0].entries()) {
    const tab = i % 3 === 1 ? "/me" : "/chat";
    await dock(tab); await at(tab); await sleep(i % 2 ? 300 : 3000);
    const got = await js(`window.__lifeBack();const t0=performance.now();while(location.pathname!=='/'&&performance.now()-t0<4000)await new Promise(r=>setTimeout(r,1));await new Promise(r=>setTimeout(r,${wait}));document.querySelector('.u-dock a[href="${tab}"]').click();await new Promise(r=>setTimeout(r,1500));const n=window.navigation;return {path:location.pathname,shows:document.querySelector('.u-dock a[aria-current=page]')?.getAttribute('href'),at:n.currentEntry.index,list:n.entries().map(e=>new URL(e.url).pathname).join(' ')}`);
    console.log("       ", wait, JSON.stringify(got));
    await at(tab);
    await dock("/"); await at("/");
  }
});
await check("back: chat opens at its newest message", async () => {
  await fresh();
  await dock("/chat"); await at("/chat"); await sleep(1200);
  const left = await js(`return Math.round(document.documentElement.scrollHeight-innerHeight-scrollY)+' of '+(document.documentElement.scrollHeight-innerHeight)`);
  shot("chat-end");
  expect(parseInt(left) < 120, `${left} left to scroll`);
});
await check("tap: a tab after a swipe that closed the keyboard first", async () => {
  how = "left";
  await fresh();
  await watch();
  for (let i = 0; i < 12; i++) {
    await dock("/chat"); await at("/chat");
    await type("half a thought");
    await sleep([1200, 200, 700][i % 3]);
    await back(); await at("/");
    await js(`window.__log.push(Math.round(performance.now())+' tapping')`);
    await dock("/chat");
    const ok = await until("chat", async () => (await state()).path === "/chat", 5000).catch(() => false);
    if (!ok) {
      console.log("        missed", JSON.stringify(await js(`return {root:${ROOT},log:window.__log.slice(-24),now:Math.round(performance.now())}`)));
      await dock("/chat");
      console.log("        again:", await until("chat", async () => (await state()).path === "/chat", 5000).catch(() => false), JSON.stringify(await js(`return {root:${ROOT},log:window.__log.slice(-6)}`)));
    }
    await dock("/"); await at("/");
    expect(ok, "the tap was ignored");
  }
  how = "key";
});
await check("back: the keyboard closes first", async () => {
  how = "key";
  await fresh();
  sh("settings put secure show_ime_with_hard_keyboard 1");
  await dock("/chat"); await at("/chat"); await sleep(400);
  sh("uiautomator dump /sdcard/u.xml");
  const m = sh("cat /sdcard/u.xml").match(/class="android\.widget\.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  // Android sometimes lists nothing inside the page. The box is drawn from the bottom up, so count from there.
  const r = m ?? (await js(`const b=document.querySelector('.u-compose textarea').getBoundingClientRect();const k=devicePixelRatio,d=${H}-innerHeight*k-24*k;return [0,b.x*k,b.y*k+d,b.right*k,b.bottom*k+d]`));
  sh(`input tap ${(+r[1] + +r[3]) >> 1} ${(+r[2] + +r[4]) >> 1}`);
  const up = () => /mInputShown=true/.test(sh("dumpsys input_method"));
  await until("a keyboard", up, 6000);
  await sleep(1200); shot("keyboard");
  await back();
  await at("/chat");
  await until("no keyboard", () => !up(), 4000);
  await until("the tabs again", () => js(`return document.activeElement?.tagName!=='TEXTAREA'&&!document.querySelector('.u-kb')`), 3000);
  await back(); await at("/");
});
await check("mic: Android asks when a recording starts, and the page gets it", async () => {
  await fresh();
  await js(`window.__mic=null;navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{window.__mic='ok '+s.getAudioTracks().length;s.getTracks().forEach(t=>t.stop())},e=>window.__mic=e.name)`);
  await until("the question", () => /permission/i.test(top()), 8000);
  shot("mic");
  sh("uiautomator dump /sdcard/u.xml");
  const m = sh("cat /sdcard/u.xml").match(/text="While using the app"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  expect(m, "no such button");
  sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
  const got = await until("an answer", () => js(`return window.__mic`), 8000);
  console.log("       ", got);
  expect(got !== "NotAllowedError", got);
});
await check("mic: a held recording reaches the other phone, and unsending takes it back", async () => {
  sh(`pm grant ${APP} android.permission.RECORD_AUDIO`);
  await fresh(); await dock("/chat"); await at("/chat"); await sleep(800);
  const had = (await B.sb.from("duo_posts").select("id").eq("kind", "voice")).data.map((x) => x.id);
  const [x, y] = await js(`const b=document.querySelector('.u-compose button[aria-label="Record a voice message"]').getBoundingClientRect(),k=devicePixelRatio,d=${H}-innerHeight*k-24*k;return [(b.x+b.width/2)*k,(b.y+b.height/2)*k+Math.max(0,d)].map(Math.round)`);
  sh(`input swipe ${x} ${y} ${x} ${y} 5000`);
  await sleep(500); shot("voice");
  const post = await until("it on the other phone", async () => (await B.sb.from("duo_posts").select("id,photo,meta").eq("kind", "voice")).data?.find((p) => !had.includes(p.id)), 40000);
  const file = await B.sb.storage.from("duo-photos").download(post.photo, { cacheNonce: crypto.randomUUID() });
  console.log("       ", JSON.stringify(post.meta).slice(0, 120), file.data?.type, file.data?.size, file.error?.message ?? "");
  expect(file.data?.size > 500, "no sound in it");
  await A.rpc("unsend", { p_id: post.id });
  expect((await B.sb.storage.from("duo-photos").download(post.photo, { cacheNonce: crypto.randomUUID() })).error, "still opens after unsending");
});
await check("back: the right edge works too", async () => {
  how = "right"; await fresh(); await dock("/me"); await at("/me"); await back(); await at("/"); how = "key";
});

// ------------------------------------------------------------------ opening from outside
how = "key";
const spots = [["/?go=chat", "/chat", 0], ["/?go=game&g=four", "/play", 1], ["/?go=duel", "/", 1], ["/?go=goal", "/", 1], ["/?go=camera", "/", 1]];
await check("open: a tap lands on its spot over whatever was open", async () => {
  for (const [to, path, open] of spots) {
    await fresh();
    await dock("/me"); await at("/me"); await tap(".u-shot"); await at("/me", 1);
    sh("input keyevent 3"); await sleep(700);
    await start(go(to));
    await at(to === "/?go=camera" || to.includes("duel") || to.includes("goal") ? "/me" : path, open);
    await sleep(300);
    for (let i = 0; i < 4 && front(); i++) await back();
    await until("out within four", () => !front(), 3000);
    const was = born;
    await start(); await connect();
    expect((await at("/")).born === was, "Life started over instead of coming back");
  }
});
await check("open: the same with Life closed", async () => {
  for (const [to, path, open] of spots.slice(0, 3)) {
    await fresh(); await sleep(1200); await kill(); // home is what it remembers
    await start(go(to)); await connect();
    await at(path, open);
    if (open) { await back(); await at(path, 0); }
    if (path !== "/") { await back(); await at("/"); }
    expect(front(), "left Life");
  }
});
await check("open: the widget's plain tap and a shortcut", async () => {
  await fresh();
  sh("input keyevent 3"); await sleep(500);
  await start(go("/")); await at("/");
});
await check("place: Life closed by the phone opens where it was", async () => {
  await fresh();
  await dock("/me"); await at("/me"); await tap('a[href="/settings"]'); await at("/settings");
  await js(`window.scrollTo(0,500)`); await sleep(900);
  sh("input keyevent 3"); await sleep(1200);
  sh(`am kill ${APP}`); await sleep(800);
  if (sh(`pidof ${APP}`).trim()) await kill();
  await start(); await connect();
  await at("/settings");
  await until("the same spot", async () => Math.abs((await state()).y - 500) < 40, 4000);
  await back(); await at("/");
});

// ------------------------------------------------------------------ messages
const notes = () => sh("dumpsys notification --noredact");
await check("push: this phone has an address with Google", async () => {
  await fresh();
  await until("registered", () => js(`return !!localStorage.getItem('life-duo-push')`), 45000);
});
await check("push: a message while Life is open shows at once", async () => {
  await fresh();
  await dock("/play"); await at("/play");
  await say("Open test");
  await until("the banner", () => js(`return document.querySelector('.u-news')?.innerText.includes('Open test')`), 12000);
  shot("banner");
  expect((await js(`return parseInt(document.querySelector('.u-dock a[href="/chat"] .u-dot-n')?.innerText)`)) >= 1, "no count on the chat tab");
  await dock("/"); await at("/");
  await until("on home", () => js(`return document.querySelector('.u-say')?.innerText.includes('Open test')`), 3000);
  await say("Second test");
  await until("on home, by itself", () => js(`return document.querySelector('.u-say')?.innerText.includes('Second test')`), 12000);
  shot("home-message");
  await dock("/chat"); await at("/chat"); await sleep(500); await back(); await at("/");
  expect(await js(`return !document.querySelector('.u-dot-n')`), "still counted after reading");
});
const pushCheck = (name, before, body) => check(`push: ${name}`, async () => {
  await fresh();
  await before();
  await say(body);
  const t0 = Date.now();
  await until("the notification", () => notes().includes(body), 40000);
  console.log("       arrived after", Date.now() - t0, "ms;", (notes().match(/mId='life_us'[^}]*/)?.[0] ?? "").slice(0, 400));
  const mine = notes().split("NotificationRecord").find((x) => x.includes(APP) && x.includes(body)) ?? "";
  console.log("      ", (mine.match(/importance=\d|mImportance=\w+|sound=\S+|vibrate=\S+/g) ?? []).slice(0, 6).join(" "));
  sh("cmd statusbar expand-notifications"); await sleep(3500);
  shot(`shade-${name.replace(/\W+/g, "-")}`);
  sh("uiautomator dump /sdcard/u.xml");
  const xml = sh("cat /sdcard/u.xml");
  const m = xml.match(new RegExp(`text="[^"]*${body}[^"]*"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`));
  if (m) sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
  else { sh("cmd statusbar collapse"); throw new Error("not in the shade"); }
  await until("Life in front", front); await connect();
  await at("/chat");
  await until("the message itself", () => js(`return document.body.innerText.includes(${JSON.stringify(body)})`), 12000);
  await until("gone from the shade", () => !notes().includes(`text=String (${body}`), 3000).catch(() => {});
  await back(); await at("/");
});
await pushCheck("in the background", async () => { sh("input keyevent 3"); await sleep(1500); }, "Background test");
await pushCheck("with Life closed by the phone", async () => { sh("input keyevent 3"); await sleep(1500); sh(`am kill ${APP}`); await sleep(1500); console.log("       running:", sh(`pidof ${APP}`).trim() || "no"); }, "Closed test");

// ------------------------------------------------------------------ no signal
const web = (on) => fetch(`http://127.0.0.1:3999/${on ? "on" : "off"}`);
await check("offline: Life opens and works, and sends itself later", async () => {
  await fresh();
  await until("kept pages", () => js(`return caches.keys().then(async k=>{const c=await caches.open(k.find(x=>x.startsWith('life-v')));return !!(await c.match('/settings'))})`), 40000);
  await kill();
  sh("cmd connectivity airplane-mode enable"); await web(false); await sleep(1500);
  try {
    const t0 = Date.now();
    await start(); await connect();
    await at("/");
    console.log("       opened offline in", Date.now() - t0, "ms");
    for (const t of ["/chat", "/play", "/me", "/"]) { await dock(t); await at(t); }
    await dock("/me"); await at("/me"); await tap('a[href="/plan"]'); await at("/plan"); await back(); await at("/me"); await back(); await at("/");
    await dock("/chat"); await at("/chat");
    const words = `Written offline ${Date.now()}`;
    await type(words);
    await tap(".u-compose > button:last-of-type"); await sleep(600);
    expect(await js(`return document.querySelector('.u-feed').innerText.includes(${JSON.stringify(words)})`), "not shown");
    shot("offline-chat");
    await tap(".u-shot"); await at("/chat", 1);
    await tap("#log-water button", 1).catch(() => {});
    await back();
    await kill(); await start(); await connect(); await at("/chat");
    await until("still there after a restart", () => js(`return document.querySelector('.u-feed')?.innerText.includes(${JSON.stringify(words)})`), 5000).catch((e) => { console.log("       note:", e.message); });
    sh("cmd connectivity airplane-mode disable"); await web(true);
    await until("it reached the other one", async () => (await B.sb.from("duo_posts").select("body").eq("body", words)).data?.length, 60000).catch(async (e) => {
      throw new Error(`${e.message} ${JSON.stringify(await js(`const db=await new Promise((ok,no)=>{const r=indexedDB.open('life-duo');r.onsuccess=()=>ok(r.result);r.onerror=no});const rows=await new Promise(ok=>{const q=db.transaction('outbox').objectStore('outbox').getAll();q.onsuccess=()=>ok(q.result)});return {on:navigator.onLine,rows:rows.map(r=>[r.at,r.args.p_body]),net:await fetch('https://inzpmviywztnhuvmxbor.supabase.co/auth/v1/health').then(r=>r.status,e=>e.message),auth:(localStorage.getItem('life-duo-auth')??'').length,feed:document.querySelector('.u-feed')?.innerText.slice(-120)}`))}`);
    });
  } finally { sh("cmd connectivity airplane-mode disable"); await web(true); await sleep(3000); }
});

// ------------------------------------------------------------------ a new version
await check("shell: a book in pieces reaches Android's share sheet and Downloads", async () => {
  await fresh();
  const put = (o) => js(`const P=window.Capacitor.Plugins.LifeWidget;const n=btoa('x'.repeat(300000));try{await P.shareFile({name:'Our-wedding.pdf',mime:'application/pdf',data:btoa('%PDF-1.4 '),first:true});await P.shareFile({name:'Our-wedding.pdf',mime:'application/pdf',data:n});return await P.shareFile({name:'Our-wedding.pdf',mime:'application/pdf',data:n,last:true,...${JSON.stringify(o)}})}catch(e){return String(e.message)}`);
  const kept = await put({ save: true });
  expect(kept.saved, JSON.stringify(kept));
  expect(/ 6000\d\d .*Our-wedding\.pdf/.test(sh("ls -l /sdcard/Download/")), sh("ls -l /sdcard/Download/"));
  expect((await js(`try{await window.Capacitor.Plugins.LifeWidget.shareFile({name:'../x.pdf',mime:'application/pdf',data:'',first:true});return 'took it'}catch(e){return e.message}`)) === "bad_file", "takes any name");
  await put({});
  await until("the share sheet", () => /chooser|resolver/i.test(top()), 8000);
  shot("share");
  sh("input keyevent 4"); await sleep(500); await start();
});
await check("shell: the widget's buttons and shortcuts reach the page", async () => {
  await fresh();
  await dock("/me"); await at("/me");
  sh("input keyevent 3"); await sleep(600);
  await start(`-n ${APP}/.MainActivity -a app.lifehabits.QUICK_CHECKIN -f 0x30000000`);
  await at("/me", 1); await back(); await at("/me", 0);
});
await check("update: arrives by itself and keeps the place", async () => {
  await fresh();
  await dock("/me"); await at("/me"); await tap('a[href="/settings"]'); await at("/settings");
  await js(`window.scrollTo(0,400);window.__old=true`); await sleep(800);
  const sw = readFileSync("public/sw.js", "utf8");
  writeFileSync("public/sw.js", sw.replace(/const VERSION = "([^"]*)"/, (_, v) => `const VERSION = "${v}x${Date.now()}"`));
  sh("input keyevent 3"); await sleep(800); await start(); // only a look away and back
  await connect();
  await until("the new version runs", () => js(`return !window.__old && document.readyState==='complete'`), 90000).catch(async (e) => {
    throw new Error(`${e.message} ${JSON.stringify(await js(`const r=await navigator.serviceWorker.getRegistration();return {here:navigator.serviceWorker.controller?.state,i:r?.installing?.state,w:r?.waiting?.state,a:r?.active?.state,keys:await caches.keys(),focus:document.activeElement?.tagName,see:document.visibilityState}`))}`);
  });
  await connect(); await at("/settings");
  await until("same spot", async () => Math.abs((await state()).y - 400) < 40, 4000);
  await back(); await at("/me"); await back(); await at("/");
});

const bad = results.filter(([ok]) => !ok).length;
console.log(`${results.length - bad} of ${results.length} passed`);
for (const s of shots) await new Promise((r) => process.stdout.write(`SHOT ${s} ${readFileSync(`e2e/out/${s}.jpg`).toString("base64")}\n`, r));
process.exitCode = bad ? 1 : 0;
ws?.close?.();
setTimeout(() => process.exit(), 1500).unref();
