// Two test phones on life's own server, made once and kept in the workflow's cache: the server lets
// only a few new phones in a day, and the real two need that room.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const src = readFileSync("src/lib/supabase.ts", "utf8");
export const URL_ = src.match(/LIFE_URL = "([^"]+)"/)[1];
export const KEY = src.match(/LIFE_PUBLISHABLE_KEY = "([^"]+)"/)[1];
const FILE = "e2e/.pair/pair.json";

export const signIn = async (a) => {
  const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword(a);
  if (error) throw error;
  const rpc = async (fn, args) => {
    const r = await sb.rpc(`duo_${fn}`, args);
    if (r.error) throw new Error(`${fn}: ${r.error.message}`);
    return r.data;
  };
  return { sb, rpc, session: data.session, id: data.user.id };
};
export const readPair = () => JSON.parse(readFileSync(FILE, "utf8"));

if (process.argv[2] === "make" && !existsSync(FILE)) {
  const phone = async (code) => {
    const r = await fetch(`${URL_}/functions/v1/duo-phone`, { method: "POST", headers: { "content-type": "application/json", apikey: KEY }, body: JSON.stringify(code ? { code } : {}) });
    const j = await r.json();
    if (!r.ok) throw new Error(`phone: ${JSON.stringify(j)}`);
    return { email: j.email, password: j.password };
  };
  const a = await phone();
  const A = await signIn(a);
  await A.rpc("start", { p_name: "Tester A", p_role: "groom", p_lang: "en", p_wedding: "2027-03-27" });
  const code = await A.rpc("code", { p_for: "partner" });
  const b = await phone(code);
  const B = await signIn(b);
  await B.rpc("join", { p_code: code, p_name: "Tester B", p_role: "bride", p_lang: "en" });
  mkdirSync("e2e/.pair", { recursive: true });
  writeFileSync(FILE, JSON.stringify({ a, b }));
  console.log("made a pair", A.id, B.id);
}
