// On life's own server, with the two test phones: a voice opens for the other one, for nobody else, and
// not after it's taken back.
import { createClient } from "@supabase/supabase-js";
import { KEY, readPair, signIn, URL_ } from "./pair.mjs";

const pair = readPair();
const [A, B] = [await signIn(pair.a), await signIn(pair.b)];
const nobody = createClient(URL_, KEY, { auth: { persistSession: false } });
const { couple_id } = (await A.sb.from("duo_members").select("couple_id").eq("user_id", A.id).single()).data;
const id = crypto.randomUUID(), path = `${couple_id}/${A.id}/${id}.webm`;
const opens = async (p, fresh = true) => !(await p.storage.from("duo-photos").download(path, fresh ? { cacheNonce: crypto.randomUUID() } : {})).error;
const bad = [];
const is = (what, got, want) => { console.log(got === want ? "ok   " : "FAIL ", what); if (got !== want) bad.push(what); };

const up = await A.sb.storage.from("duo-photos").upload(path, new Blob([new Uint8Array(900)], { type: "audio/webm" }), { contentType: "audio/webm", cacheControl: "0" });
if (up.error) throw up.error;
is("not before it's sent", await opens(B.sb), false);
await A.rpc("send", { p_id: id, p_kind: "voice", p_body: null, p_photo: path, p_meta: { secs: 1 }, p_reply: null });
is("the other phone opens it", await opens(B.sb), true);
await opens(B.sb, false); // leaves a copy at the plain address
is("nobody else opens it", await opens(nobody), false);
is("nor the copy left on the way", await opens(nobody, false), false);
await A.rpc("unsend", { p_id: id });
is("not after it's taken back", await opens(B.sb), false);
console.log("      the plain address, for the one who had it:", await opens(B.sb, false) ? "still answers for a while" : "closed");
await A.sb.storage.from("duo-photos").remove([path]);
process.exit(bad.length ? 1 : 0);
