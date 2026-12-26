// "Later" on a reminder, in the real Android shell on an emulator: with Life open, closed and after a restart.
// Talks to the shell the way the site does (LifeWidget.schedule), so it needs no account. Run by reminders.yml.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";

const APP = "app.lifehabits";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync("adb", a, { timeout: 40000, encoding: "utf8", maxBuffer: 64e6, stdio: ["ignore", "pipe", "pipe"] });
const sh = (c) => { try { return adb("shell", c); } catch (e) { return String(e.stdout ?? "") + String(e.stderr ?? ""); } };
const until = async (what, f, ms = 15000) => {
  const t0 = Date.now();
  for (;;) {
    try { const v = await f(); if (v) return v; } catch {}
    if (Date.now() - t0 > ms) throw new Error(`never: ${what}`);
    await sleep(500);
  }
};

let ws, n = 0;
const waiting = new Map();
async function connect() {
  ws?.close?.();
  const page = await until("the page answers", async () => {
    const pid = sh(`pidof ${APP}`).trim().split(/\s+/)[0];
    if (!pid) return null;
    adb("forward", "tcp:9222", `localabstract:webview_devtools_remote_${pid}`);
    return (await (await fetch("http://127.0.0.1:9222/json")).json()).find((p) => p.type === "page" && p.webSocketDebuggerUrl);
  }, 60000);
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id); };
}
const js = async (code) => {
  const id = ++n;
  const d = await new Promise((ok, no) => {
    setTimeout(() => no(new Error("no answer")), 8000);
    waiting.set(id, ok);
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true } }));
  });
  if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description);
  return d.result?.result?.value;
};

const start = async () => { sh(`am start -n ${APP}/.MainActivity`); await connect(); await until("Life has loaded", () => js(`return !!window.Capacitor?.Plugins?.LifeWidget && !!document.querySelector('.u')`), 60000); await sleep(5000); };
const EN = { later: "Later", button: "Done", body: "Due now.", laterBody: "Back, as you asked.", laterMorning: "From last night." };
const AR = { later: "لاحقًا", button: "تم", body: "حان موعدها الآن.", laterBody: "عاد التذكير كما طلبت.", laterMorning: "من ليلة أمس." };
const give = (id, title, text = EN) => js(`const now=Date.now();await window.Capacitor.Plugins.LifeWidget.schedule({items:[{id:'${id}',at:now+4000,title:'${title}',kind:'habit',habitId:'${id}',day:'2026-12-26',laterMin:1,laterBy:now+36e6,laterNext:now+6e7,...${JSON.stringify(text)}}],open:['${id}']});return 1`);
const shade = (title) => sh("dumpsys notification --noredact").split("NotificationRecord(").filter((x) => x.includes(`pkg=${APP}`) && x.includes(`(${title})`)).length;
// Only alarms still ahead: the same dump also lists the history of ones that rang or were taken off.
const alarms = () => {
  const all = sh("dumpsys alarm");
  const ahead = (all.match(/#\d+: Alarm\{[^}]*app\.lifehabits\}\s*\n\s*tag=\S*REMINDER_BACK/g) ?? []).length;
  console.log(`       alarms ahead ${ahead}, mentions in the whole dump ${(all.match(/REMINDER_BACK/g) ?? []).length}`);
  return ahead;
};
const open = async () => { sh("cmd statusbar expand-notifications"); await sleep(2500); };
const press = async (label) => {
  await open();
  await until(`a button ${label}`, async () => {
    sh("uiautomator dump /sdcard/u.xml");
    const xml = sh("cat /sdcard/u.xml");
    const m = [...xml.matchAll(/text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)].find((x) => x[1].toLowerCase() === label.toLowerCase());
    if (m) return sh(`input tap ${(+m[2] + +m[4]) >> 1} ${(+m[3] + +m[5]) >> 1}`), true;
    // Folded: open the first notification with its arrow.
    const x = xml.match(/content-desc="Expand"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    if (x) sh(`input tap ${(+x[1] + +x[3]) >> 1} ${(+x[2] + +x[4]) >> 1}`);
  }, 25000);
  await sleep(800);
  sh("cmd statusbar collapse");
};
mkdirSync("e2e/out", { recursive: true });
const shots = [];
const shot = (name) => { sh("screencap -p /sdcard/s.png"); adb("pull", "/sdcard/s.png", `e2e/out/${name}.png`); execFileSync("convert", [`e2e/out/${name}.png`, "-resize", "400x", "-quality", "70", `e2e/out/${name}.jpg`]); shots.push(name); };
const results = [];
const check = async (name, f) => {
  const t0 = Date.now();
  try { await f(); results.push(true); console.log(`ok    ${name} (${Date.now() - t0} ms)`); }
  catch (e) { results.push(false); console.log(`FAIL  ${name}: ${e.message}`); shot(`fail-${results.length}`); }
  sh("cmd statusbar collapse"); sh("cmd notification cancel_all");
};
const expect = (v, what) => { if (!v) throw new Error(what); };
const arrives = (title, ms = 200000) => until(`${title} in the shade`, () => shade(title) === 1, ms);
const gone = (title) => until(`${title} gone`, () => shade(title) === 0, 8000);
/** Nothing more of it for a while after it came back. */
const once = async (title) => { expect(alarms() === 0, "another alarm waits"); await sleep(3000); expect(shade(title) === 1, "twice"); };

await start();
sh(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`);
console.log("api", sh("getprop ro.build.version.sdk").trim());

await check("with Life open: goes away, comes back once, and Done works after it", async () => {
  await give("t-open", "Open walk"); await arrives("Open walk");
  await open(); shot("reminder-en"); await press("Later"); await gone("Open walk");
  expect(alarms() >= 1, "no alarm was set");
  await arrives("Open walk"); await once("Open walk");
  await press("Done"); await gone("Open walk");
  expect(alarms() === 0, "still waiting after Done");
});
await check("Arabic", async () => {
  await give("t-ar", "Arabic walk", AR); await arrives("Arabic walk"); await open(); shot("reminder-ar"); await press(AR.later); await gone("Arabic walk");
  await arrives("Arabic walk");
});
await check("ticked in Life meanwhile: never comes back", async () => {
  await give("t-tick", "Ticked walk"); await arrives("Ticked walk"); await press("Later"); await gone("Ticked walk");
  expect(alarms() === 1, "no alarm was set");
  await js(`await window.Capacitor.Plugins.LifeWidget.schedule({items:[],open:[]});return 1`);
  expect(alarms() === 0, "its alarm is still there");
  await sleep(100000); expect(shade("Ticked walk") === 0, "it came back");
});
await check("with Life closed by the phone", async () => {
  await give("t-closed", "Closed walk"); await arrives("Closed walk");
  sh("input keyevent 3"); await sleep(1500); sh(`am kill ${APP}`); await sleep(1500);
  expect(!sh(`pidof ${APP}`).trim(), "Life still runs");
  await press("Later"); await gone("Closed walk"); sh(`am kill ${APP}`);
  await arrives("Closed walk"); await once("Closed walk");
});
await check("after a restart", async () => {
  await start(); await give("t-boot", "Restart walk"); await arrives("Restart walk"); await press("Later"); await gone("Restart walk");
  await sleep(3000);
  adb("reboot"); await sleep(8000);
  execFileSync("adb", ["wait-for-device"], { timeout: 200000 });
  await until("the phone is up", () => sh("getprop sys.boot_completed").trim() === "1", 200000);
  await arrives("Restart walk", 240000); await once("Restart walk");
});

const bad = results.filter((x) => !x).length;
console.log(`${results.length - bad} of ${results.length} passed`);
for (const s of shots) await new Promise((r) => process.stdout.write(`SHOT ${s} ${readFileSync(`e2e/out/${s}.jpg`).toString("base64")}\n`, r));
process.exitCode = bad ? 1 : 0;
setTimeout(() => process.exit(), 1500).unref();
