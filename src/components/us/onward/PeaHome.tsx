"use client";
import { useState } from "react";
import { daysBetween } from "@/lib/dates";
import { ROOM_ITEMS, ROOM_PETS, unlockedItems, type RoomPet } from "@/lib/duo/homeRoom";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Over } from "../parts";
import type { Us } from "../useUs";

const KEY = "life.pea.room";

/** Flat 2D cozy couple living room with unlockable milestone decor and pet companion. */
export function PeaHome({ us, close }: { us: Us; close: () => void }) {
  const { s, lang, myRole, theirRole, wedding } = us;
  const ar = lang === "ar";
  const [saved, setSaved] = useState<{ pet: RoomPet; hidden: string[] }>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? "null") ?? { pet: "cat", hidden: [] }; } catch { return { pet: "cat", hidden: [] }; }
  });
  const save = (next: { pet: RoomPet; hidden: string[] }) => {
    setSaved(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  const stats = {
    games: s.games.filter((g) => g.over_at).length,
    posts: s.posts.length,
    goals: s.goals.filter((g) => g.done_at).length,
    days: wedding ? Math.max(0, Math.abs(daysBetween(us.today, wedding))) : 0,
  };
  const unlocked = new Set(unlockedItems(stats));
  const has = (id: string) => unlocked.has(id) && !saved.hidden.includes(id);

  return (
    <Over title={ar ? "بيتنا الدافي" : "Our Pea Home"} tone="u-skybg" onClose={close}>
      <div className="u-pad u-stack" style={{ gap: 14 }}>
        <div style={{ position: "relative", borderRadius: 28, overflow: "hidden", background: "#fff6e3", border: "3px solid var(--u-ink)" }}>
          <svg viewBox="0 0 360 240" style={{ display: "block", width: "100%" }} aria-label={ar ? "غرفة المعيشة" : "Living room"}>
            {/* Floor & wall */}
            <rect width={360} height={165} fill="#fcefd6" />
            <rect y={165} width={360} height={75} fill="#d8b589" />
            {/* Window */}
            <rect x={135} y={32} width={90} height={76} rx={10} fill="#bfe0ff" stroke="#1b2445" strokeWidth={3} />
            <line x1={180} y1={32} x2={180} y2={108} stroke="#1b2445" strokeWidth={2.5} />
            <line x1={135} y1={70} x2={225} y2={70} stroke="#1b2445" strokeWidth={2.5} />
            {has("frames") && (
              <g><rect x={42} y={48} width={38} height={46} rx={4} fill="#fff" stroke="#1b2445" strokeWidth={2.5} /><circle cx={61} cy={71} r={10} fill="#ff8a6b" />
              <rect x={280} y={48} width={38} height={46} rx={4} fill="#fff" stroke="#1b2445" strokeWidth={2.5} /><circle cx={299} cy={71} r={10} fill="#3f7bf6" /></g>
            )}
            {has("rug") && <ellipse cx={180} cy={205} rx={108} ry={22} fill="#ff8a6b" opacity={0.85} />}
            {has("lamp") && (
              <g><line x1={52} y1={178} x2={52} y2={116} stroke="#1b2445" strokeWidth={4} /><path d="M34 118h36l-8-26H42Z" fill="#ffc531" stroke="#1b2445" strokeWidth={2.5} /></g>
            )}
            {has("books") && (
              <g><rect x={274} y={108} width={60} height={64} rx={5} fill="#8c6239" stroke="#1b2445" strokeWidth={2.5} />
              <rect x={282} y={118} width={10} height={18} fill="#ff5d4d" /><rect x={294} y={116} width={10} height={20} fill="#3f7bf6" /><rect x={306} y={120} width={12} height={16} fill="#ffc531" /></g>
            )}
            {has("plant") && (
              <g><rect x={238} y={142} width={22} height={24} rx={4} fill="#d97757" stroke="#1b2445" strokeWidth={2} />
              <circle cx={249} cy={132} r={12} fill="#35b679" /><circle cx={240} cy={126} r={8} fill="#4fd18e" /></g>
            )}
            {has("tea") && (
              <g><ellipse cx={180} cy={186} rx={36} ry={10} fill="#8c6239" stroke="#1b2445" strokeWidth={2} />
              <rect x={164} y={172} width={12} height={12} rx={3} fill="#fff" stroke="#1b2445" strokeWidth={2} />
              <rect x={184} y={172} width={12} height={12} rx={3} fill="#fff" stroke="#1b2445" strokeWidth={2} /></g>
            )}
          </svg>
          <div style={{ position: "absolute", bottom: 18, left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "flex-end", gap: 14 }}>
            <Bean role={theirRole} face="happy" size={62} bust />
            {saved.pet !== "none" && <span style={{ fontSize: "2rem" }} aria-label={saved.pet}>{saved.pet === "cat" ? "🐱" : saved.pet === "bird" ? "🐦" : "🐰"}</span>}
            <Bean role={myRole} face="love" size={62} bust />
          </div>
        </div>

        <section className="v-box">
          <h2 className="u-h2">{ar ? "الرفيق" : "Companion"}</h2>
          <div className="up-qchips" style={{ marginTop: 8 }}>
            {ROOM_PETS.map((p) => (
              <button key={p.id} type="button" style={saved.pet === p.id ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { vibrate("tick"); save({ ...saved, pet: p.id }); }}>{p[lang]}</button>
            ))}
          </div>
        </section>

        <section className="v-box">
          <h2 className="u-h2">{ar ? "أغراض البيت" : "Decor items"}</h2>
          <div className="up-qchips" style={{ marginTop: 8 }}>
            {ROOM_ITEMS.map((it) => {
              const ok = unlocked.has(it.id);
              const on = has(it.id);
              return (
                <button key={it.id} type="button" disabled={!ok} style={on ? { background: "var(--u-ink)", color: "var(--u-bg)" } : { opacity: ok ? 1 : 0.45 }}
                  onClick={() => { vibrate("tick"); save({ ...saved, hidden: on ? [...saved.hidden, it.id] : saved.hidden.filter((x) => x !== it.id) }); }}>
                  {ok ? it[lang] : `🔒 ${it.unlock}`}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </Over>
  );
}
