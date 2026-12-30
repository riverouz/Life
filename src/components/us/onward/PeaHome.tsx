"use client";
import { useEffect, useRef, useState } from "react";
import { countRoomActiveDays, ROOM_ITEMS, ROOM_PETS, unlockedItems, type RoomPet } from "@/lib/duo/homeRoom";
import { partOf24 } from "@/lib/duo/now";
import { vibrate } from "../../ui";
import { BirdPetArt, BunnyPetArt, CatPetArt } from "../art/StudioArt";
import { Bean } from "../Bean";
import { Over } from "../parts";
import { useHour, type Us } from "../useUs";

const KEY = "life.pea.room";

/** Flat 2D cozy couple living room with time-of-day window, interactive lamp, steamy tea, and flat 2D pet companion. */
export function PeaHome({ us, close }: { us: Us; close: () => void }) {
  const { s, lang, myRole, theirRole, wedding } = us;
  const hour = useHour();
  const part = partOf24(hour ?? 12);
  const ar = lang === "ar";
  const [saved, setSaved] = useState<{ pet: RoomPet; hidden: string[]; lampOn?: boolean }>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? "null") ?? { pet: "cat", hidden: [], lampOn: true }; } catch { return { pet: "cat", hidden: [], lampOn: true }; }
  });
  const [petSays, setPetSays] = useState<string | null>(null);
  const [steam, setSteam] = useState(0);
  const petTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(petTimer.current), []);

  const save = (next: { pet: RoomPet; hidden: string[]; lampOn?: boolean }) => {
    setSaved(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  const stats = {
    games: s.games.filter((g) => g.over_at).length,
    posts: s.posts.length,
    goals: s.goals.filter((g) => g.done_at).length,
    days: countRoomActiveDays({ blooms: s.blooms, days: s.days, reveals: s.reveals, today: us.today, wedding }),
  };
  const unlocked = new Set(unlockedItems(stats));
  const has = (id: string) => unlocked.has(id) && !saved.hidden.includes(id);
  const lampOn = saved.lampOn !== false && has("lamp");

  const petPet = () => {
    vibrate("tick");
    clearTimeout(petTimer.current);
    const msg =
      saved.pet === "cat" ? (ar ? "مياو 💛" : "Purr! 💛")
        : saved.pet === "bird" ? (ar ? "زقزق!" : "Chirp!")
          : (ar ? "نطّة!" : "Hop!");
    setPetSays(msg);
    petTimer.current = setTimeout(() => setPetSays(null), 1300);
  };

  const skyFill = part === "night" ? "#202b5c" : part === "morning" ? "#fde4cf" : part === "evening" ? "#f6b89e" : "#bfe0ff";

  return (
    <Over title={ar ? "بيتنا الدافي" : "Our Pea Home"} tone="u-skybg" onClose={close}>
      <div className="u-pad u-stack" style={{ gap: 14 }}>
        <div className="st-room-stage st-paper" data-part={part}>
          <svg viewBox="0 0 360 240" style={{ display: "block", width: "100%" }} aria-label={ar ? "غرفة المعيشة" : "Living room"}>
            {/* Floor & wall */}
            <rect width={360} height={165} fill="var(--st-room-wall)" />
            <rect y={165} width={360} height={75} fill="var(--st-room-floor)" />
            {/* Window with live time-of-day sky */}
            <rect x={135} y={32} width={90} height={76} rx={10} fill={skyFill} stroke="#1b2445" strokeWidth={3} />
            {part === "night" ? (
              <>
                <path d="M160 54a10 10 0 1 0 10 14 8 8 0 1 1-10-14Z" fill="#ffe082" />
                <circle cx={196} cy={48} r={2} fill="#fff3c4" />
                <circle cx={208} cy={62} r={1.8} fill="#fff3c4" />
                <circle cx={150} cy={82} r={1.6} fill="#fff3c4" />
              </>
            ) : part === "morning" || part === "evening" ? (
              <circle cx={180} cy={part === "morning" ? 64 : 84} r={15} fill="#ffc531" />
            ) : (
              <path d="M152 68h42a7 7 0 0 0 0-14 10 10 0 0 0-19-2 8 8 0 0 0-23 16Z" fill="#ffffff" />
            )}
            <line x1={180} y1={32} x2={180} y2={108} stroke="#1b2445" strokeWidth={2.5} />
            <line x1={135} y1={70} x2={225} y2={70} stroke="#1b2445" strokeWidth={2.5} />

            {/* Soft flat lamp light beam when lamp is toggled on */}
            {lampOn && (
              <polygon points="44,118 60,118 118,225 4,225" fill="#ffe48f" opacity={part === "night" ? 0.34 : 0.16} />
            )}

            {has("frames") && (
              <g>
                <rect x={42} y={48} width={38} height={46} rx={4} fill="#fff" stroke="#1b2445" strokeWidth={2.5} />
                <circle cx={61} cy={71} r={10} fill="#ff8a6b" />
                <rect x={280} y={48} width={38} height={46} rx={4} fill="#fff" stroke="#1b2445" strokeWidth={2.5} />
                <circle cx={299} cy={71} r={10} fill="#3f7bf6" />
              </g>
            )}
            {has("rug") && <ellipse cx={180} cy={205} rx={108} ry={22} fill="#ff8a6b" opacity={0.85} />}
            {has("lamp") && (
              <g style={{ cursor: "pointer" }} onClick={() => { vibrate("tick"); save({ ...saved, lampOn: !lampOn }); }}>
                <line x1={52} y1={178} x2={52} y2={116} stroke="#1b2445" strokeWidth={4} />
                <path d="M34 118h36l-8-26H42Z" fill={lampOn ? "#ffc531" : "#c7cbd8"} stroke="#1b2445" strokeWidth={2.5} />
              </g>
            )}
            {has("books") && (
              <g>
                <rect x={274} y={108} width={60} height={64} rx={5} fill="#8c6239" stroke="#1b2445" strokeWidth={2.5} />
                <rect x={282} y={118} width={10} height={18} fill="#ff5d4d" />
                <rect x={294} y={116} width={10} height={20} fill="#3f7bf6" />
                <rect x={306} y={120} width={12} height={16} fill="#ffc531" />
              </g>
            )}
            {has("plant") && (
              <g>
                <rect x={238} y={142} width={22} height={24} rx={4} fill="#d97757" stroke="#1b2445" strokeWidth={2} />
                <circle cx={249} cy={132} r={12} fill="#35b679" />
                <circle cx={240} cy={126} r={8} fill="#4fd18e" />
              </g>
            )}
            {has("tea") && (
              <g style={{ cursor: "pointer" }} onClick={() => { vibrate("tick"); setSteam((n) => n + 1); }}>
                <ellipse cx={180} cy={186} rx={36} ry={10} fill="#8c6239" stroke="#1b2445" strokeWidth={2} />
                <rect x={164} y={172} width={12} height={12} rx={3} fill="#fff" stroke="#1b2445" strokeWidth={2} />
                <rect x={184} y={172} width={12} height={12} rx={3} fill="#fff" stroke="#1b2445" strokeWidth={2} />
                {steam > 0 && (
                  <g key={steam} className="st-steam">
                    <path d="M170 168q-3-6 0-12" fill="none" stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" />
                    <path d="M190 168q3-6 0-12" fill="none" stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" />
                  </g>
                )}
              </g>
            )}
          </svg>
          <div style={{ position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "flex-end", gap: 12 }}>
            <Bean role={theirRole} face="happy" size={62} bust />
            {saved.pet !== "none" && (
              <button
                type="button"
                className={`st-room-pet ${petSays ? "st-pet-hop" : ""}`}
                aria-label={saved.pet}
                onClick={petPet}
              >
                {petSays && <span className="st-pet-say">{petSays}</span>}
                {saved.pet === "cat" ? <CatPetArt size={46} happy={!!petSays} />
                  : saved.pet === "bird" ? <BirdPetArt size={46} happy={!!petSays} />
                    : <BunnyPetArt size={46} happy={!!petSays} />}
              </button>
            )}
            <Bean role={myRole} face="love" size={62} bust />
          </div>
        </div>

        <section className="st-paper" style={{ padding: "0.95rem 1rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <h2 className="u-h2">{ar ? "الرفيق" : "Companion"}</h2>
            {has("lamp") && (
              <button type="button" data-paper aria-pressed={lampOn} className="st-chip-btn" data-primary={lampOn || undefined} onClick={() => { vibrate("tick"); save({ ...saved, lampOn: !lampOn }); }}>
                {lampOn ? (ar ? "💡 المصباح شغال" : "💡 Lamp on") : (ar ? "المصباح مطفي" : "Lamp off")}
              </button>
            )}
          </div>
          <div className="up-qchips" style={{ marginTop: 8 }}>
            {ROOM_PETS.map((p) => (
              <button key={p.id} type="button" data-paper aria-pressed={saved.pet === p.id} style={saved.pet === p.id ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { vibrate("tick"); save({ ...saved, pet: p.id }); }}>{p[lang]}</button>
            ))}
          </div>
        </section>

        <section className="st-paper" style={{ padding: "0.95rem 1rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <h2 className="u-h2">{ar ? "أغراض البيت" : "Decor items"}</h2>
            <span className="st-micro u-num">{unlocked.size}/{ROOM_ITEMS.length}</span>
          </div>
          <div className="up-qchips" style={{ marginTop: 8 }}>
            {ROOM_ITEMS.map((it) => {
              const ok = unlocked.has(it.id);
              const on = has(it.id);
              return (
                <button key={it.id} type="button" data-paper aria-pressed={on} disabled={!ok} style={on ? { background: "var(--u-ink)", color: "var(--u-bg)" } : { opacity: ok ? 1 : 0.45 }}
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
