"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { addDays } from "@/lib/dates";
import { isCoopGame, summarizeRivalry, type GameTallyRow } from "@/lib/duo/arcade";
import { prizeOf, raceOf, weekOf } from "@/lib/duo/race";
import { openGame } from "@/lib/duo/overlay";
import { post, readGameTallies } from "@/lib/duo/store";
import { putThing } from "@/lib/duo/things";
import type { Game, GameKind } from "@/lib/duo/types";
import { LEGACY_WEEKLY_STAKE_KEY, readLocalWeeklyStake, stakeFromThings, WEEKLY_STAKE_STORAGE_KEY } from "@/lib/duo/worldSync";
import { holdStill } from "@/lib/feel";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import { Pan, Roll } from "../parts";
import type { Us } from "../useUs";
import { GameArt } from "./art";
import { Preview } from "./Preview";

/** The week's race over every game with a winner, plus synced editable stakes, co-op sync meter, and all-time rivalry modal. */
export function Race({ us }: { us: Us }) {
  const { s, w, wt, lang, today, myRole, theirRole, name } = us;
  const ar = lang === "ar";
  const paired = s.phase === "paired";
  const week = weekOf(today), now = raceOf(s.games, week, s.me), was = raceOf(s.games, addDays(week, -7), s.me);
  const [localStake, setLocalStake] = useState<string>(readLocalWeeklyStake);
  const [editStake, setEditStake] = useState(false);
  const [draftStake, setDraftStake] = useState("");
  const [tallies, setTallies] = useState<GameTallyRow[] | null>(null);
  const [loadingTallies, setLoadingTallies] = useState(false);
  const [sharingTallies, setSharingTallies] = useState(false);

  const activeStake = paired ? stakeFromThings(s.things, week, localStake) : localStake;
  const prize = (from: string) => activeStake.trim() || prizeOf(s.couple?.id ?? "", from)[ar ? 1 : 0];
  const top = Math.max(now.mine, now.theirs), opens = !top && was.mine !== was.theirs;
  const line = opens ? (was.mine > was.theirs ? w : wt)(was.mine > was.theirs ? "week.won" : "week.lost", { p: prize(addDays(week, -7)) }) : w("week.prize", { p: prize(week) });
  const coopWins = s.games.filter((g) => g.over_at && isCoopGame(g.kind)).length;
  const coopTarget = Math.max(5, Math.ceil((coopWins + 1) / 5) * 5);
  const rivalry = tallies ? summarizeRivalry(tallies) : null;

  const openTallies = async () => {
    if (loadingTallies) return;
    vibrate("tap");
    setLoadingTallies(true);
    try {
      setTallies(await readGameTallies());
    } catch {
      toast("⚠️", ar ? "تعذر التحميل" : "Could not load");
    } finally {
      setLoadingTallies(false);
    }
  };

  const shareTallies = async () => {
    if (!rivalry || sharingTallies) return;
    setSharingTallies(true);
    try {
      const msg = ar
        ? `🏆 سجل المنافسة الكلي: ${rivalry.mineTotal} – ${rivalry.theirsTotal} (${rivalry.totalGames} لعبة)`
        : `🏆 All-time scorecard: ${rivalry.mineTotal} – ${rivalry.theirsTotal} (${rivalry.totalGames} games)`;
      await post({ kind: "text", body: msg });
      vibrate("done");
      toast("💌", ar ? "انرسلت للشات" : "Sent to chat");
      setTallies(null);
    } catch {
      toast("⚠️", ar ? "تعذر الإرسال" : "Could not send");
    } finally {
      setSharingTallies(false);
    }
  };

  const step = (mine: boolean) => {
    const n = mine ? now.mine : now.theirs, ahead = n - (mine ? now.theirs : now.mine);
    const face: Face = !top ? "happy" : ahead > 0 ? "laugh" : ahead < 0 ? "grumpy" : "wink";
    return (
      <div className="pl-step" data-role={mine ? myRole : theirRole} data-lead={ahead > 0 || undefined} style={{ "--n": top ? n / Math.max(top, 3) : 0 } as CSSProperties}>
        <Bean role={mine ? myRole : theirRole} face={face} look={mine ? -3 : 3} size={96} touch act={ahead > 0 ? { key: `${week}${n}`, do: ["party", "dance"] } : { key: `${week}${n}`, do: "hop" }} />
        <b className="u-big u-num"><Roll value={String(n)} /></b>
      </div>
    );
  };
  return (
    <header className="pl-top st-paper" data-paper aria-label={`${name} ${now.theirs}, ${w("you")} ${now.mine}`}>
      <div className="pl-steps">{step(false)}{step(true)}</div>
      <p className="pl-prize">{line}</p>
      <div className="up-qchips" style={{ justifyContent: "center", marginTop: 6 }}>
        <button data-paper type="button" onClick={() => { setDraftStake(activeStake); setEditStake(true); }}>{w("play.stakes")}</button>
        <button data-paper type="button" disabled={loadingTallies} onClick={() => void openTallies()}>{w("play.rivalry")}</button>
      </div>
      {coopWins > 0 && (
        <div style={{ width: "100%", maxWidth: 260, marginTop: 8 }}>
          <small className="u-quiet" style={{ display: "block", textAlign: "center", marginBottom: 4 }}>{ar ? `تعاونكم سوا: ${coopWins}/${coopTarget}` : `Co-op sync: ${coopWins}/${coopTarget}`}</small>
          <div className="up-coop-bar"><span style={{ width: `${Math.min(100, (coopWins / coopTarget) * 100)}%` }} /></div>
        </div>
      )}
      {editStake && (
        <Pan title={w("play.stakes")} onClose={() => setEditStake(false)}>
          <form className="u-stack" onSubmit={(e) => {
            e.preventDefault();
            const v = draftStake.trim();
            setLocalStake(v);
            try {
              if (v) localStorage.setItem(WEEKLY_STAKE_STORAGE_KEY, v);
              else {
                localStorage.removeItem(WEEKLY_STAKE_STORAGE_KEY);
                localStorage.removeItem(LEGACY_WEEKLY_STAKE_KEY);
              }
            } catch {}
            if (paired) void putThing({ id: `stake-${week}`, list: "stakes", title: v }, { title: v, kind: week, gone: !v });
            setEditStake(false);
          }}>
            <input
              className="u-field"
              maxLength={60}
              dir="auto"
              value={draftStake}
              placeholder={ar ? "مثلاً: عشا على الخاسر" : "e.g. Loser makes tea"}
              onChange={(e) => setDraftStake(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && draftStake.length > 0) {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraftStake("");
                }
              }}
            />
            <button type="submit" data-paper className="u-btn">{w("save")}</button>
          </form>
        </Pan>
      )}
      {tallies && rivalry && (
        <Pan title={w("play.rivalry")} onClose={() => setTallies(null)}>
          <div className="u-stack" style={{ gap: 10 }}>
            {tallies.length === 0 ? (
              <p className="u-quiet">{ar ? "العبوا أول لعبة!" : "Play a game first!"}</p>
            ) : (
              <>
                <div className="st-paper st-rival-head" data-paper>
                  <div>
                    <small className="st-micro">{ar ? "النتيجة الكلية" : "All-time series"}</small>
                    <b className="u-big u-num" dir="ltr" style={{ display: "block" }}>{rivalry.mineTotal} – {rivalry.theirsTotal}</b>
                  </div>
                  <div style={{ textAlign: "end" }}>
                    <small className="u-quiet u-num" style={{ display: "block" }}>{ar ? `${rivalry.totalGames} لعبة` : `${rivalry.totalGames} games`}</small>
                    {rivalry.bestMeld !== null && (
                      <span className="st-world-pill u-num" style={{ position: "static", marginTop: 4 }}>
                        {ar ? `أقل محاولات: ${rivalry.bestMeld}` : `Best meld: ${rivalry.bestMeld}`}
                      </span>
                    )}
                  </div>
                </div>
                {tallies.map((t) => (
                  <button
                    key={t.kind}
                    type="button"
                    className="st-paper st-rival-row"
                    data-paper
                    onClick={() => { vibrate("tap"); setTallies(null); openGame(t.kind as GameKind); }}
                  >
                    <GameArt kind={t.kind as GameKind} size={30} />
                    <div className="u-grow" style={{ textAlign: "start" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                        <b style={{ fontWeight: 800 }}>{w(`game.${t.kind as GameKind}`)}</b>
                        <span className="u-num" dir="ltr" style={{ fontWeight: 900 }}>
                          {t.mine} – {t.theirs}
                          {t.draws > 0 && <small className="u-quiet"> ({t.draws})</small>}
                        </span>
                      </div>
                      <div className="st-rival-bar" aria-hidden>
                        <span style={{ width: `${rivalry.shareOf(t)}%` }} />
                      </div>
                    </div>
                  </button>
                ))}
                {paired && (
                  <button
                    data-paper
                    type="button"
                    className="u-btn st-end-share"
                    disabled={sharingTallies}
                    onClick={() => void shareTallies()}
                  >
                    {sharingTallies ? (ar ? "جاري الإرسال..." : "Sending...") : (ar ? "شارك النتيجة بالشات" : "Share scorecard to chat")}
                  </button>
                )}
              </>
            )}
          </div>
        </Pan>
      )}
    </header>
  );
}

export type Seat = { k: GameKind; g?: Game; join: boolean; mine: boolean };
export function Deck({ us, seats }: { us: Us; seats: Seat[] }) {
  const { w, wt, myRole, theirRole, lang } = us;
  const ar = lang === "ar";
  return (
    <div className="pl-deck" data-n={Math.min(2, seats.length)}>
      {seats.map(({ k, g, join, mine }) => {
        const role = !g || mine ? myRole : theirRole;
        const says = join ? w("chat.join") : g ? (mine ? w(g.over_at ? "lines.read" : "play.yours") : wt("play.theirs")) : w("play.start");
        return (
          <button key={k} type="button" className="pl-card st-paper" data-paper data-role={role} data-mine={(mine || !g) || undefined} onClick={() => openGame(k)}>
            <span className="st-mode-tag" data-coop={isCoopGame(k) || undefined}>{isCoopGame(k) ? (ar ? "تعاوني" : "Co-op") : "1v1"}</span>
            <Preview us={us} kind={k} g={g} />
            <span className="pl-who u-live" key={role}><Bean role={join ? theirRole : role} face={join ? "happy" : mine || !g ? "wink" : "look"} size={56} bust act={{ key: g?.moved_at ?? "", do: mine ? "nod" : "think" }} /></span>
            <span className="pl-foot"><b className="u-h2">{w(`game.${k}`)}</b><span className="pl-go">{says}</span></span>
          </button>
        );
      })}
    </div>
  );
}

export function Shelf({ us, kinds, tone, fresh }: { us: Us; kinds: GameKind[]; tone: (k: GameKind) => string; fresh: (k: GameKind) => boolean }) {
  const { s, w, myRole, theirRole, lang } = us, ar = lang === "ar", box = useRef<HTMLDivElement>(null), busy = useRef(false);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const node = box.current;
    return () => {
      mounted.current = false;
      clearTimeout(spinTimer.current);
      busy.current = false;
      node?.querySelectorAll<HTMLElement>("[data-kind]").forEach((el) => delete el.dataset.lit);
    };
  }, []);
  const wins = (k: GameKind, me: boolean) => s.games.filter((g) => g.kind === k && g.winner && (g.winner === s.me) === me).length;
  const pick = () => {
    if (busy.current || !kinds.length) return;
    vibrate("confirm");
    const at = Math.floor(Math.random() * kinds.length), tiles = [...(box.current?.querySelectorAll<HTMLElement>("[data-kind]") ?? [])];
    if (holdStill() || tiles.length < 3) return openGame(kinds[at]);
    busy.current = true;
    setSpinning(true);
    const hops = tiles.length + at;
    let i = 0;
    const stepHop = () => {
      if (!mounted.current) return;
      const el = tiles[i % tiles.length];
      el.dataset.lit = "";
      vibrate("tick");
      const delay = i === hops ? 260 : 34 + 90 * (i / hops) ** 2;
      spinTimer.current = setTimeout(() => {
        delete el.dataset.lit;
        if (!mounted.current) return;
        if (i >= hops) {
          busy.current = false;
          setSpinning(false);
          if (box.current?.isConnected) openGame(kinds[at]);
          return;
        }
        i += 1;
        stepHop();
      }, delay);
    };
    stepHop();
  };
  return (
    <div className="pl-shelf" ref={box}>
      {kinds.map((k) => {
        const [a, b] = [wins(k, false), wins(k, true)];
        return (
          <button key={k} type="button" data-kind={k} data-paper className={`${tone(k)} st-shelf-tile`} onClick={() => openGame(k)}>
            <span className="st-mode-tag" data-coop={isCoopGame(k) || undefined}>{isCoopGame(k) ? (ar ? "تعاوني" : "Co-op") : "1v1"}</span>
            <GameArt kind={k} size={56} /><b>{w(`game.${k}`)}</b>
            {fresh(k) ? <small data-role={myRole}>{w("chat.new")}</small> : a + b > 0 && <span className="pl-tally" aria-label={`${us.name} ${a}, ${w("you")} ${b}`}><i className="u-num" data-role={theirRole}>{a}</i><i className="u-num" data-role={myRole}>{b}</i></span>}
          </button>
        );
      })}
      <button type="button" className="pl-any" data-paper disabled={spinning} aria-busy={spinning || undefined} style={{ gridColumn: `span ${Math.max(1, 3 - (kinds.length % 3))}` }} onClick={pick}><Icon name="dice" className="size-12" /><b>{w("play.any")}</b></button>
    </div>
  );
}
