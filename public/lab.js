/*
 * Life on sample phones, side by side, for looking at a screen without a real pair (see NOTES.md, "Sample phones").
 * /lab.html?p=him,ar,light,1.5,/play&p=her,ar,light,1.5,/chat
 * Each p: who (him, her, new, new2) , language, light|dark , text size , page [, width, height, flags]. Flags: next, still, read (stories already opened).
 * &wed=0&plan: the wedding is in that many days, and the day has a plan that is on now. &then: words from a year ago.
 * Two made-up people and a small stand-in for the server live in this page's memory. The real server is never asked,
 * and each phone keeps its own drawer in this browser, apart from the real Life. A frame asks for this by its name.
 */
"use strict";
const SERVER = "https://inzpmviywztnhuvmxbor.supabase.co";
const HIM = "00000000-0000-4000-8000-00000000000a", HER = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-0000000000cc";
const q = new URLSearchParams(location.search);
const phones = q.getAll("p").map((x, i) => { const [who = "him", lang = "ar", look = "light", tz = "1", path = "/", w = "384", h = "832", ...flags] = x.split(","); return { i, who, lang, look, tz: Number(tz), path, w: Number(w), h: Number(h), flags }; });
/** Phones that have never opened Life: new is his, new2 hers. With one of them here, nobody is in the pair yet. */
const NEW = (f) => /^new/.test(f.who);
const AR = (phones[0]?.lang ?? "ar") === "ar", say = (ar, en) => (AR ? ar : en);
const now = Date.now(), iso = (ms) => new Date(ms).toISOString(), ago = (min) => iso(now - min * 60000), dayAgo = (n) => { const d = new Date(now + 3 * 3600e3 - n * 864e5); return d.toISOString().slice(0, 10); };
// &as=x: two windows of one browser share its storage, so each takes a drawer of its own.
const AS = (q.get("as") ?? "").replace(/[^a-z]/g, "");
const uid = () => crypto.randomUUID();

// &wed=0: the wedding is in that many days. &plan: the day has a plan, and it is on now.
const WED = q.has("wed") ? dayAgo(-Number(q.get("wed"))) : "2027-03-27";

// ---------------------------------------------------------------- the two, and what they have done
const all = { food: true, water: true, drinks: true, mood: true, sleep: true, weight: true, habits: true, steps: true, workout: true, waist: true, stand: true, energy: true, asked: true };
const T = {
  duo_couples: [{ id: C, wedding_on: WED, trip_to: null, trip_from: null, trip_till: null }],
  duo_members: [{ user_id: HIM, seat: 0, name: say("محمد", "Mohammed"), role: "groom", lang: AR ? "ar" : "en", share: all, seen_at: ago(3), read_at: ago(1), wear: {} }, { user_id: HER, seat: 1, name: say("سارة", "Sara"), role: "bride", lang: AR ? "ar" : "en", share: all, seen_at: ago(2), read_at: ago(9), wear: {} }],
  duo_posts: [], duo_reacts: [], duo_reveals: [], duo_reveal_parts: [], duo_duels: [], duo_duel_days: [], duo_goals: [], duo_goal_adds: [], duo_days: [], duo_marks: [], duo_album: [], duo_album_out: [], duo_games: [], duo_moves: [], duo_jobs: [], duo_seals: [], duo_nights: [], duo_things: [], duo_habits: [], duo_habit_days: [],
};
for (let i = 0; i < 30; i++) for (const [u, k] of [[HIM, 3], [HER, 7]]) T.duo_days.push({ user_id: u, day: dayAgo(i), data: { steps: 5200 + ((i * 1733 * k) % 6200), sleep: 390 + ((i * 47 * k) % 120), water: 4 + ((i * k) % 5), mood: 3 + ((i * k) % 3), habits: [75, 100, 50, 80, 100, 60, 90][(i * k) % 7] }, updated_at: ago(5) });
const talk = [
  [2990, 1, "صباح الخير. هل نمت جيدًا؟", "Good morning. Did you sleep?"], [2986, 0, "نومًا عميقًا. وأنتِ؟", "Like a stone. You?"], [2985, 1, "ست ساعات، لكنها هانئة", "Six hours, but good ones"], [2984, 1, "اتصل الخياط بشأن الفستان", "Also the tailor called about the dress"], [2979, 0, "وماذا قال؟", "And?"], [2978, 1, "الجمعة الساعة الخامسة. ستأتي معي.", "Friday at 5. You are coming with me."], [2977, 0, "لم أتمنَّ شيئًا أكثر من هذا", "I have never wanted anything more"], [2976, 1, "😂😂", "😂😂"],
  [1500, 0, "هل وصلتِ؟", "Did you get there?"], [1493, 1, "نعم، قبل قليل. الطريق كان مزدحمًا جدًا اليوم.", "Yes, just now. The road was packed today."], [1492, 1, null, null, "sticker", { face: "wink" }], [1470, 0, null, null, "game", {}],
  [96, 0, "ماذا نأكل الليلة؟", "What do we eat tonight?"], [94, 1, "شيئًا خفيفًا. لقد أخفيت غدائي بالفعل", "Something light. I hid my lunch already"], [93, 1, "ولن أخبرك ما هو", "And I am not telling you what it was"], [90, 0, "هذا ليس عدلًا", "That is not fair"], [88, 0, null, null, "sticker", { face: "grumpy" }], [12, 1, "اشترِ خبزًا في طريقك من فضلك", "Pick up some bread on your way please"], [10, 0, "حاضر", "Will do"], [6, 1, "أحبك", "I love you"],
];
const said = talk.map(([min, seat, ar, en, kind = "text", meta = {}]) => { const p = { id: uid(), author: seat ? HER : HIM, kind, body: say(ar, en), photo: null, meta, reply_to: null, created_at: ago(min), gone_at: null }; T.duo_posts.push(p); return p; });
said[15].reply_to = said[14].id;
T.duo_reacts.push({ post_id: said[6].id, user_id: HER, face: "❤️", at: ago(2970) }, { post_id: said[17].id, user_id: HIM, face: "love", at: ago(9) });
const game = (kind, first, moves, over, winner, min, seed = 7) => { const g = { id: uid(), couple_id: C, kind, seed, first, moves: moves.length, over_at: over ? ago(min) : null, winner: winner ?? null, created_at: ago(min + 40), moved_at: ago(min) }; T.duo_games.push(g); moves.forEach(([u, move], n) => T.duo_moves.push({ game_id: g.id, n, user_id: u, move, at: ago(min + moves.length - n) })); return g; };
if (!q.has("fresh")) {
  game("four", HIM, [3, 3, 2, 4, 4, 1, 5, 2].map((c, i) => [i % 2 ? HER : HIM, { c }]), false, null, 14);
  game("dots", HER, [], false, null, 200, 3);
  [["four", HIM, 1470], ["four", HER, 2900], ["tug", HER, 3000], ["tug", HER, 1600], ["pairs", HIM, 4200], ["dots", HIM, 1300], ["four", HIM, 9000], ["pairs", HER, 12000], ["draw", null, 1400], ["meld", null, 2500]].forEach(([k, w, m], i) => game(k, i % 2 ? HIM : HER, [], true, w, m, i));
}
// &set={"games":[{"kind":"dots","first":0,"moves":[[0,{"l":3}]],"seals":[[0,0,"tea"]]}],"strips":[…]}: games just as far as they are wanted, seats for people.
// &scene=dots does the same with one of the games below, &story=12 with a story that both have written.
const INK = [{ c: 0, w: 14, p: [300, 700, 300, 450, 500, 280, 700, 450, 700, 700, 300, 700] }, { c: 1, w: 14, p: [440, 700, 440, 560, 560, 560, 560, 700] }, { c: 2, w: 14, p: [760, 180, 840, 180, 860, 240, 800, 290, 740, 250, 760, 180] }];
const no1 = (text) => [1, { sys: "guess", round: 0, text, ok: false, up: false }];
const SCENES = {
  pick: { kind: "draw", moves: [] },
  draw: { kind: "draw", moves: [[0, { round: 0, strokes: INK, b: [[[3, 5], "ic"], [[6], "مث"]] }], no1(say("بيت", "house")), no1(say("شجرة", "tree"))], seals: [[0, 0, "ice cream|مثلجات"]] },
  draw2: { kind: "draw", moves: [[0, { round: 0, strokes: INK, b: [[[3, 3, 7], "ho"], [[5, 4], "من"]] }]], seals: [[0, 0, "hot air balloon|منطاد هواء"]] },
  dots: { kind: "dots", moves: [] },
  dots4: { kind: "dots", moves: [[0, { l: 0, q: 1 }], [1, { l: 5 }], [0, { l: 30 }], [1, { l: 31 }], [1, { l: 12 }], [0, { l: 40 }], [1, { l: 48 }]] },
  dots5: { kind: "dots", moves: [[0, { l: 0 }], [1, { l: 5 }], [0, { l: 30 }], [1, { l: 31 }], [1, { l: 12 }], [0, { l: 40 }], [1, { l: 59 }]] },
  pairs: { kind: "pairs", moves: [[0, { a: 0, b: 1 }], [1, { a: 2, b: 3 }]] },
  found: { kind: "pairs", moves: [[0, 6, 16], [0, 5, 15], [0, 1, 18], [0, 4, 12], [0, 7, 17], [1, 7, 10], [1, 17, 19], [1, 8, 13], [1, 3, 9]].map(([u, a, b]) => [u, { a, b }]) },
  won: { kind: "four", moves: [0, 1, 0, 1, 0, 1, 0].map((c, i) => [i % 2, { c }]) },
  wall: { kind: "draw", moves: [0, 1, 2, 3, 4, 5].flatMap((r) => [[r % 2, { round: r, strokes: INK }], [1 - (r % 2), { sys: "guess", round: r, text: "x", ok: r !== 3, up: r === 3 }]]), seals: ["house|بيت", "ice cream|مثلجات", "hot air balloon|منطاد هواء", "robot|روبوت", "wedding cake|كعكة زفاف", "traffic jam|ازدحام مروري"].map((w, r) => [r, r % 2, w]) },
  road: { kind: "meld", moves: [0, 1, 2, 3].map((round) => [null, { sys: "open", round, same: round === 3 }]), seals: [["بحر", "سماء", "sea", "sky"], ["أزرق", "غيم", "blue", "cloud"], ["مطر", "شتاء", "rain", "winter"], ["ثلج", "الثلج", "snow", "snow"]].flatMap(([a, b, c, d], r) => [[r, 0, say(a, c)], [r, 1, say(b, d)]]) },
  tug: { kind: "tug", moves: [] },
  meld: { kind: "meld", moves: [[null, { sys: "open", round: 0 }], [null, { sys: "open", round: 1 }]], seals: [[0, 0, say("بحر", "sea")], [0, 1, say("سماء", "sky")], [1, 0, say("أزرق", "blue")], [1, 1, say("غيم", "cloud")]] },
};
const SET = JSON.parse(q.get("set") ?? "{}"), seat = (n) => (n === null ? null : n ? HER : HIM);
(q.get("scene") ?? "").split(",").forEach((k) => SCENES[k] && (SET.games ??= []).push({ seed: 5, ...SCENES[k] }));
if (q.has("story")) SET.strips = q.get("story").split(",").map((n) => ({ id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, n: Number(n), by: 0, created_at: ago(90 - n), mine: [0, 1, 2, 3].map((l) => ({ f: ["happy", "wink", "shock", "love"][l], l })), theirs: [1, 2, 3, 0].map((l) => ({ f: ["lol", "shy", "cool", "grumpy"][l], l })), theirs_in: true, put_at: ago(30), done_at: ago(30), my_marks: null, their_marks: null }));
(SET.games ?? []).forEach((x) => {
  T.duo_games = T.duo_games.filter((g) => g.kind !== x.kind || g.over_at || x.over);
  const g = game(x.kind, seat(x.first ?? 0), x.moves.map(([u, m]) => [seat(u), m]), x.over, x.winner === undefined ? null : seat(x.winner), x.min ?? 5, x.seed);
  (x.seals ?? []).forEach(([round, u, body]) => T.duo_seals.push({ game_id: g.id, round, user_id: seat(u), body, opened_at: ago(4) }));
});
// &then: something was said a year ago today.
if (q.has("then")) for (let i = 0; i < 40; i++) T.duo_posts.push({ id: uid(), author: i % 2 ? HER : HIM, kind: "text", body: i === 20 ? say("أجمل يوم في حياتي كان على النهر معك", "The best day of my life was the one by the river with you") : say(`سطر قديم ${i}`, `Old line ${i}`), photo: null, meta: {}, reply_to: null, created_at: iso(new Date(now).setFullYear(new Date(now).getFullYear() - 1) - (i - 20) * 6 * 60000), gone_at: null });
const clock = (min) => iso(now + 3 * 3600e3 + min * 60000).slice(11, 16);
if (q.has("plan")) [[-150, "0", "الحلاق", "Barber"], [-90, "1", "تصفيف الشعر والمكياج", "Hair and make-up"], [-10, "both", "صور للعروسين", "Photos of the two"], [40, "both", "الزفة", "Zaffa"], [160, "both", "العشاء", "Dinner"], [280, "both", "الكعكة", "The cake"]].forEach(([min, who, ar, en], i) => T.duo_things.push({ id: `t-${i}`, list: "day", title: say(ar, en), note: null, kind: i < 2 ? "ready" : "party", who, day: null, clock: clock(min), done_at: null, done_by: null, gone_at: null, at: ago(500 - i) }));
said[11].meta = { game: T.duo_games.find((g) => g.over_at)?.id };
if (q.has("alone")) T.duo_members.splice(q.get("alone") === "her" ? 0 : 1, 1);

if (phones.some(NEW)) { T.duo_members = []; T.duo_posts = []; T.duo_games = []; T.duo_days = []; }

// ---------------------------------------------------------------- the stand-in for the server
const frames = new Set(), presence = {};
const tell = (topic, event, payload, not) => frames.forEach((s) => s.topics.has(topic) && s !== not && s.out([null, null, topic, event, payload]));
const changed = (...tables) => tables.forEach((t) => tell(`realtime:duo:${C}`, "broadcast", { type: "broadcast", event: "change", payload: { t } }));
const post = (author, kind, more) => T.duo_posts.push({ id: uid(), author, kind, body: null, photo: null, meta: {}, reply_to: null, created_at: iso(Date.now()), gone_at: null, ...more });
const no = (message) => { throw { code: "P0001", message }; };
const RPC = {
  send: (me, a) => { if (!T.duo_posts.some((p) => p.id === a.p_id)) post(me, a.p_kind, { id: a.p_id, body: a.p_body, photo: a.p_photo, meta: a.p_meta ?? {}, reply_to: a.p_reply }); changed("duo_posts"); },
  react: (me, a) => { T.duo_reacts = T.duo_reacts.filter((r) => !(r.post_id === a.p_post && r.user_id === me)); if (a.p_face) T.duo_reacts.push({ post_id: a.p_post, user_id: me, face: a.p_face, at: iso(Date.now()) }); changed("duo_reacts"); },
  unsend: (me, a) => { const p = T.duo_posts.find((x) => x.id === a.p_id); if (p) Object.assign(p, { gone_at: iso(Date.now()), body: null, photo: null }); changed("duo_posts"); },
  edit: (me, a) => { const p = T.duo_posts.find((x) => x.id === a.p_id); if (p) Object.assign(p, { body: a.p_body, meta: { ...p.meta, edited: true } }); changed("duo_posts"); },
  keep: (me, a) => { const p = T.duo_posts.find((x) => x.id === a.p_id); if (p) { const { kept: _, ...rest } = p.meta; p.meta = a.p_on ? { ...rest, kept: true } : rest; } changed("duo_posts"); },
  read: (me, a) => { const m = T.duo_members.find((x) => x.user_id === me); if (m && (!m.read_at || a.p_at > m.read_at)) { m.read_at = a.p_at; changed("duo_members"); } },
  me_set: (me, { p }) => { Object.assign(T.duo_members.find((x) => x.user_id === me), p); changed("duo_members"); },
  game_new: (me, a) => { const on = T.duo_games.find((g) => g.kind === a.p_kind && !g.over_at); if (on) return on; const g = { id: uid(), couple_id: C, kind: a.p_kind, seed: Math.floor(Math.random() * 1e9), first: me, moves: 0, over_at: null, winner: null, created_at: iso(Date.now()), moved_at: iso(Date.now()) }; T.duo_games.push(g); changed("duo_games"); return g; },
  game_move: (me, a) => { const g = T.duo_games.find((x) => x.id === a.p_game); if (!g || g.over_at || g.moves !== a.p_n) return false; T.duo_moves.push({ game_id: g.id, n: a.p_n, user_id: me, move: a.p_move, at: iso(Date.now()) }); g.moves++; g.moved_at = iso(Date.now()); changed("duo_moves"); return true; },
  game_over: (me, a) => { const g = T.duo_games.find((x) => x.id === a.p_game); if (g && !g.over_at) { g.over_at = iso(Date.now()); g.winner = a.p_winner ?? null; post(me, "game", { meta: { game: g.id } }); changed("duo_games", "duo_posts"); } },
  seal: (me, a) => { T.duo_seals.push({ game_id: a.p_game, round: a.p_round, user_id: me, body: a.p_body, opened_at: null }); const two = T.duo_seals.filter((x) => x.game_id === a.p_game && x.round === a.p_round); if (two.length > 1) { two.forEach((x) => (x.opened_at = iso(Date.now()))); const g = T.duo_games.find((x) => x.id === a.p_game); T.duo_moves.push({ game_id: g.id, n: g.moves++, user_id: null, move: { sys: "open", round: a.p_round }, at: iso(Date.now()) }); } changed("duo_seals", "duo_moves"); },
  thing_put: (me, a) => { const { done, gone, ...set } = a.p, at = iso(Date.now()); let t = T.duo_things.find((x) => x.id === a.p_id); if (!t) T.duo_things.push((t = { id: a.p_id, list: a.p_list, title: "", note: null, kind: null, who: null, day: null, clock: null, done_at: null, done_by: null, gone_at: null })); Object.assign(t, set, { at }, done === undefined ? null : { done_at: done ? at : null, done_by: done ? (me === HIM ? 0 : 1) : null }, gone === undefined ? null : { gone_at: gone ? at : null }); changed("duo_things"); },
  dress: (me, a) => { const m = T.duo_members.find((x) => x.seat === a.p_seat); if (m) m.wear = a.p_wear; changed("duo_members"); },
  numbers: () => { const n = (f) => [HIM, HER].map((u) => T.duo_posts.filter((p) => p.author === u && !p.gone_at && f(p)).length); return { since: ago(200000), all: n(() => true).map((x) => x + 2000), photos: n((p) => p.kind === "photo").map((x) => x + 210), voice: [41, 12], faces: n((p) => p.kind === "sticker").map((x) => x + 90), first: [88, 140], late: [61, 33], days: 131, best: { day: dayAgo(40), n: 214 }, run: 44, hour: 23, kept: 18, emoji: [[["\u2764", 402], ["😂", 311], ["🙏", 44]], [["😂", 640], ["🥹", 220], ["\u2764", 199]]] }; },
  code: () => "KQTR-4827",
  start: (me, a) => { T.duo_members.push({ user_id: me, seat: a.p_role === "groom" ? 0 : 1, name: a.p_name, role: a.p_role, lang: a.p_lang, share: {}, seen_at: iso(Date.now()), read_at: null, wear: {} }); return C; },
  join: (me, a) => { if (a.p_code.replace(/\W/g, "") !== "KQTR4827") no("wrong_code"); RPC.start(me, a); changed("duo_members"); return C; },
  garden: () => (q.has("fresh") ? [] : [1, 2, 4, 5, 7, 8, 9, 12, 13, 15, 16, 18, 20, 21].map((n) => ({ day: dayAgo(n), kind: n % 5 ? undefined : "game" }))), cakes: () => [], votes: () => [], letters: () => [], quizzes: () => [], lines: (me) => (SET.strips ?? []).map((x) => (me === HER ? { ...x, mine: x.theirs, theirs: x.mine } : x)),
  active_moves: () => { const open = new Set(T.duo_games.filter((g) => !g.over_at).map((g) => g.id)); const cut = ago(14 * 1440); return T.duo_moves.filter((m) => open.has(m.game_id) || m.at >= cut).slice(-4000); },
  game_tallies: (me) => { const map = {}; for (const g of T.duo_games) { const k = g.kind; map[k] ??= { kind: k, mine: 0, theirs: 0, draws: 0, total: 0, best_meld: null }; if (!g.over_at) continue; map[k].total++; if (!g.winner) map[k].draws++; else if (g.winner === me) map[k].mine++; else map[k].theirs++; if (k === "meld" && g.moves > 0 && (map[k].best_meld == null || g.moves < map[k].best_meld)) map[k].best_meld = g.moves; } return Object.values(map); },
  posts_around: (_me, a) => { const idx = T.duo_posts.findIndex((p) => p.id === a.p_id); if (idx < 0) return []; const half = Math.max(1, Math.min(Number(a.p_half ?? 40), 100)); return T.duo_posts.slice(Math.max(0, idx - half + 1), idx + half + 1); },
  game_forfeit: (me, a) => { const g = T.duo_games.find((x) => x.id === a.p_game); if (g && !g.over_at) { const other = T.duo_members.find((m) => m.user_id !== me)?.user_id ?? null; g.over_at = iso(Date.now()); g.winner = other; g.moved_at = iso(Date.now()); changed("duo_games"); } },
  pin: (_me, a) => { const p = T.duo_posts.find((x) => x.id === a.p_id); if (p && !p.gone_at) { const { pinned: _, ...rest } = p.meta ?? {}; p.meta = a.p_on ? { ...rest, pinned: true } : rest; changed("duo_posts"); } },
  checklist_toggle: (_me, a) => { const p = T.duo_posts.find((x) => x.id === a.p_id); const items = p?.meta?.items; if (p && !p.gone_at && Array.isArray(items) && items[a.p_index]) { items[a.p_index] = { ...items[a.p_index], done: !items[a.p_index].done }; changed("duo_posts"); } },
};
Object.assign(RPC, { seal_near: RPC.seal, guess_near: (me, a) => { const g = T.duo_games.find((x) => x.id === a.p_game), word = T.duo_seals.find((x) => x.game_id === a.p_game && x.round === a.p_round)?.body ?? "", ok = word.split("|").includes(a.p_body); T.duo_moves.push({ game_id: g.id, n: g.moves++, user_id: me, move: { sys: "guess", round: a.p_round, text: a.p_body, ok, up: false }, at: iso(Date.now()) }); changed("duo_moves"); return ok; } });
const asked = [];
function serve(me, method, url, body) {
  const name = url.pathname.split("/").pop();
  if (url.pathname.endsWith("/functions/v1/duo-phone")) return { email: "a@b.c", password: "x" };
  if (url.pathname.includes("/auth/")) return { ...session(me), user: person(me) };
  if (url.pathname.includes("/rpc/")) { const f = RPC[name.replace(/^duo_/, "")]; asked.push([me === HIM ? "him" : "her", name, body]); return f ? f(me, body ?? {}) ?? null : null; }
  if (url.pathname.includes("/storage/")) return { Key: "x" };
  let rows = [...(T[name] ?? [])];
  if (/^duo_/.test(name) && !T.duo_members.some((m) => m.user_id === me)) rows = [];
  for (const [k, v] of url.searchParams) {
    if (k === "select" || k === "limit" || k === "order") continue;
    const m = v.match(/^(\w+)\.(.*)$/s); if (!m) continue; const [, op, x] = m;
    rows = rows.filter((r) => (op === "eq" ? String(r[k]) === x : op === "gte" ? r[k] >= x : op === "lt" ? r[k] < x : op === "gt" ? r[k] > x : op === "is" ? r[k] == null : op === "in" ? x.slice(1, -1).split(",").map((y) => y.replace(/"/g, "")).includes(String(r[k])) : op === "ilike" ? new RegExp(x.replace(/[%*]/g, ".*").replace(/_/g, "."), "i").test(r[k] ?? "") : true));
  }
  const [by, way] = (url.searchParams.get("order") ?? "").split(".");
  if (by) rows.sort((a, b) => (a[by] < b[by] ? -1 : a[by] > b[by] ? 1 : 0) * (way === "desc" ? -1 : 1));
  return rows.slice(0, Number(url.searchParams.get("limit") ?? 1000));
}
const person = (id) => ({ id, aud: "authenticated", email: "a@b.c" });
const b64 = (o) => btoa(JSON.stringify(o)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const session = (id) => ({ access_token: `${b64({ alg: "HS256" })}.${b64({ sub: id, exp: 4e9, role: "authenticated" })}.x`, refresh_token: "r", token_type: "bearer", expires_in: 3e9, expires_at: 4e9 });

// ---------------------------------------------------------------- a phone, set up before any of Life's own code runs in it
const drawers = {};
window.labPhone = (w) => {
  const f = phones[Number(w.name.slice(9))]; if (!f) return;
  const root = w.document.documentElement, me = /^her|2$/.test(f.who) ? HER : HIM, box = (drawers[f.i] ??= new Map(Object.entries({ "theme-v4": f.look, theme: f.look, "life-lang": f.lang, "life-role": f.who === "her" ? "bride" : "groom", ...(q.has("density") ? { "life-density": q.get("density") } : {}), ...(NEW(f) ? {} : { "life-duo-auth": JSON.stringify({ ...session(me), user: person(me) }) }), ...(f.flags.includes("read") ? { "life-duo-lifted": JSON.stringify((SET.strips ?? []).map((x) => x.id)) } : {}), ...(f.flags.includes("still") ? { "life-moves": "0" } : {}) })));
  if (f.last) { box.delete("life-place"); f.last = false; }
  if (NEW(f) && !f.met) { f.met = true; box.delete("life-role"); }
  const store = new Proxy({ getItem: (k) => box.get(String(k)) ?? null, setItem: (k, v) => void box.set(String(k), String(v)), removeItem: (k) => void box.delete(String(k)), clear: () => box.clear(), key: (i) => [...box.keys()][i] ?? null }, { get: (t, k) => (k === "length" ? box.size : t[k] ?? box.get(k)), ownKeys: () => [...box.keys()], getOwnPropertyDescriptor: (t, k) => (box.has(k) ? { value: box.get(k), enumerable: true, configurable: true } : undefined) });
  Object.defineProperty(w, "localStorage", { value: store, configurable: true });
  const held = new Map(); Object.defineProperty(w, "sessionStorage", { configurable: true, value: { getItem: (k) => held.get(k) ?? null, setItem: (k, v) => void held.set(k, String(v)), removeItem: (k) => void held.delete(k), clear: () => held.clear(), key: (i) => [...held.keys()][i] ?? null, get length() { return held.size; } } });
  held.set("life-hello", q.has("hello") ? "" : "1");
  if (q.has("hello")) held.delete("life-hello");
  const idb = w.IDBFactory.prototype, open = idb.open;
  idb.open = function (name, v) { return v === undefined ? open.call(this, `lab${AS}${f.i}-${name}`) : open.call(this, `lab${AS}${f.i}-${name}`, v); };
  try { delete w.Navigator.prototype.serviceWorker; } catch {} // Life asks whether it is there at all
  w.addEventListener("DOMContentLoaded", () => { const c = w.document.createElement("style"); c.textContent = "::-webkit-scrollbar{display:none}"; w.document.head.append(c); });
  const real = w.fetch.bind(w);
  w.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url ?? String(input), location.href);
    if (url.origin !== SERVER) return real(input, init);
    await new Promise((r) => setTimeout(r, 60));
    const body = typeof init.body === "string" ? JSON.parse(init.body) : null, H = { "content-type": "application/json" };
    try { return new w.Response(JSON.stringify(serve(me, init.method ?? "GET", url, body)), { status: 200, headers: H }); }
    catch (e) { return new w.Response(JSON.stringify(e.code ? e : { code: "X", message: String(e) }), { status: 400, headers: H }); }
  };
  w.WebSocket = class {
    static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
    constructor(url) { this.url = url; this.readyState = 0; this.topics = new Map(); this.binaryType = "arraybuffer"; setTimeout(() => { this.readyState = 1; frames.add(this); this.onopen?.({}); }, 30); }
    out(m) { setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: JSON.stringify(m) }), 40); }
    close() { this.topics.forEach((_, t) => this.leave(t)); frames.delete(this); this.readyState = 3; this.onclose?.({ code: 1000 }); }
    leave(topic) { const k = this.topics.get(topic), m = presence[topic]?.[k]; if (m) { delete presence[topic][k]; tell(topic, "presence_diff", { joins: {}, leaves: { [k]: { metas: m } } }); } }
    send(data) {
      if (typeof data !== "string") { const b = new Uint8Array(data), s = (a, n) => new TextDecoder().decode(b.slice(a, a + n)), [, j, r, t, e, m] = b; let o = 7 + j + r; const topic = s(o, t); o += t; const event = s(o, e); o += e + m; return tell(topic, "broadcast", { type: "broadcast", event, payload: JSON.parse(new TextDecoder().decode(b.slice(o))) }, this); }
      const [jr, ref, topic, event, p] = JSON.parse(data), ok = (x = {}) => this.out([jr, ref, topic, "phx_reply", { status: "ok", response: x }]);
      if (event === "phx_join") { this.topics.set(topic, p.config?.presence?.key); ok({ postgres_changes: [] }); return this.out([null, null, topic, "presence_state", Object.fromEntries(Object.entries(presence[topic] ?? {}).map(([k, metas]) => [k, { metas }]))]); }
      if (event === "phx_leave") { this.leave(topic); this.topics.delete(topic); return ok(); }
      if (event === "presence") { const k = this.topics.get(topic); if (!k) return ok(); if (p.event === "untrack") { this.leave(topic); return ok(); } const old = (presence[topic] ??= {})[k], metas = [{ phx_ref: uid(), ...p.payload }]; presence[topic][k] = metas; ok(); return tell(topic, "presence_diff", { joins: { [k]: { metas } }, leaves: old ? { [k]: { metas: old } } : {} }); }
      if (event === "broadcast") return tell(topic, "broadcast", p, this);
      ok();
    }
  };
  if (f.flags.includes("next")) root.setAttribute("data-next", "");
  w.addEventListener("error", (e) => note(f, e.message)); const err = w.console.error; w.console.error = (...a) => { note(f, a.map(String).join(" ").slice(0, 300)); err.apply(w.console, a); };
  // A phone set to large text grows the type and leaves the boxes: every font size in the stylesheets, times that.
  if (f.tz !== 1) { root.style.setProperty("--tz", String(f.tz)); const grow = () => enlarge(w, f.tz); w.addEventListener("DOMContentLoaded", grow); w.addEventListener("load", grow); setInterval(() => { try { grow(); } catch {} }, 700); }
};
const grown = new WeakSet();
function enlarge(w, by) {
  const walk = (rules) => { for (const r of rules) { if (r.cssRules?.length) walk(r.cssRules); const v = r.style?.fontSize; if (v && !/^[\d.]+(em|%)$|inherit|^0/.test(v)) r.style.setProperty("font-size", `calc((${v}) * ${by})`, r.style.getPropertyPriority("font-size")); } };
  for (const s of w.document.styleSheets) if (!grown.has(s)) { grown.add(s); try { walk(s.cssRules); } catch {} }
  for (const el of w.document.querySelectorAll('[style*="font-size"]')) if (!el.dataset.grown) { el.dataset.grown = "1"; el.style.fontSize = `calc((${el.style.fontSize}) * ${by})`; }
  if (!w.document.body.dataset.grown) { w.document.body.dataset.grown = "1"; const px = parseFloat(w.getComputedStyle(w.document.body).fontSize); if (px < 16 * by) w.document.body.style.fontSize = `${by}rem`; }
}
const bad = [], note = (f, m) => { bad.push(`${f.who}: ${m}`); document.getElementById("say").textContent = bad.join(" | ").slice(0, 900); };

// ---------------------------------------------------------------- setting them out
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const book = (name) => new Promise((ok, no_) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = no_; });
async function setOut(f, frame) {
  const go = (path) => new Promise((ok) => { frame.onload = ok; frame.src = `${path}${path.includes("?") ? "&" : "?"}lab=1`; });
  await go(NEW(f) ? "/settings" : "/settings?demo=1"); await wait(NEW(f) ? 2000 : 2600);
  const d = await book(`lab${AS}${f.i}-life`), tx = d.transaction(["settings", "entries", "meta"], "readwrite"), get = (s, k) => new Promise((ok) => { const r = tx.objectStore(s).get(k); r.onsuccess = () => ok(r.result); });
  let s = await get("settings", "me"); for (let n = 0; !s && n < 400; n++) s = await get("settings", "me"); if (s) tx.objectStore("settings").put({ ...s, language: f.lang, weddingDate: WED });
  const p = (await get("entries", "prefs")) ?? { id: "prefs", kind: "prefs", day: null, data: {}, deleted: false, updatedAt: "2026-01-01T00:00:00.000Z", dirty: 0 };
  tx.objectStore("entries").put({ ...p, data: { ...p.data, ...(NEW(f) ? {} : { role: f.who === "her" ? "bride" : "groom" }), seen: [...(p.data.seen ?? []), "welcome", "whatsnew-2026-12-11"] } });
  if (!NEW(f)) for (let i = 0; i < 40; i++) tx.objectStore("meta").put({ key: `health:day:${dayAgo(i)}`, value: JSON.stringify({ steps: i ? 4800 + ((i * 2311) % 6900) : 7420, resting: 58 + ((i * 7) % 6), standHours: 6 + (i % 5), wake: `0${7 + (i % 2)}:${10 + ((i * 13) % 45)}`, deep: 48 + ((i * 17) % 50), km: 3.4 + ((i * 7) % 40) / 10, spo2: 95 + (i % 4) }) });
  await new Promise((ok) => (tx.oncomplete = ok)); d.close();
  f.last = true;
  await go(f.path);
}
(async () => {
  for (const { name } of (await indexedDB.databases?.()) ?? []) if (new RegExp(`^lab${AS}\\d`).test(name)) indexedDB.deleteDatabase(name);
  await Promise.all(phones.map((f) => { const frame = document.createElement("iframe"); frame.name = `life-lab:${f.i}`; frame.title = `${f.who} ${f.i}`; frame.style.width = `${f.w}px`; frame.style.height = `${f.h}px`; document.getElementById("phones").append(frame); return setOut(f, frame); }));
  document.title = "Ready";
  // &do=phone~what, in order: words on a button (or its label), !type words, !scroll pixels, !wait ms, !go path, !swipe start|end words
  for (const one of q.getAll("do")) {
    const [i, ...r] = one.split("~"), what = r.join("~"), frame = document.getElementsByName(`life-lab:${i}`)[0], w = frame?.contentWindow, d = w?.document; if (!w) continue;
    const seen = (el) => el.getClientRects().length && w.getComputedStyle(el).visibility !== "hidden";
    const find = (t) => { const all = [...d.querySelectorAll("button, a, [role=button], [role=tab], input, textarea, [data-day]")].filter(seen).reverse(), name = (e) => e.getAttribute("aria-label") ?? e.placeholder ?? e.textContent.trim(); return all.find((e) => name(e) === t) ?? all.find((e) => name(e).includes(t) || e.textContent.includes(t)); };
    const [, act, arg] = what.match(/^!(\w+) ?(.*)$/s) ?? [];
    if (act === "wait") { await wait(Number(arg)); continue; }
    for (let n = 0; n < 40; n++) {
      if (act === "scroll") { w.scrollBy({ top: Number(arg), behavior: "instant" }); break; }
      if (act === "go") { find(arg)?.click(); break; }
      if (act === "type") { const box = [...d.querySelectorAll("input:not([type=file]):not([type=checkbox]), textarea")].filter(seen).pop(); if (!box) { await wait(100); continue; } box.focus(); Object.getOwnPropertyDescriptor(w[box.tagName === "TEXTAREA" ? "HTMLTextAreaElement" : "HTMLInputElement"].prototype, "value").set.call(box, arg); box.dispatchEvent(new w.Event("input", { bubbles: true })); break; }
      const el = find(what); if (el) { el.scrollIntoView({ block: "nearest" }); el.dispatchEvent(new w.PointerEvent("pointerdown", { bubbles: true, pointerId: 1 })); el.dispatchEvent(new w.PointerEvent("pointerup", { bubbles: true, pointerId: 1 })); el.click(); break; }
      await wait(100); if (n === 39) note({ who: i }, `no "${what}"`);
    }
    await wait(350);
  }
  document.title = "Done";
})();
