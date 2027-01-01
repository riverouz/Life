"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { canReplayGame, filterArcadeGames, initialReplayStep, type ArcadeFilter } from "@/lib/duo/arcade";
import { rpc } from "@/lib/duo/client";
import { openGame, useGame } from "@/lib/duo/overlay";
import { userOf } from "@/lib/duo/games/types";
import { playDots } from "@/lib/duo/games/dots";
import { playPairs } from "@/lib/duo/games/pairs";
import { playTug } from "@/lib/duo/games/tug";
import { playFlip } from "@/lib/duo/games/flip";
import { DRAW_ROUNDS, playDraw, playMeld } from "@/lib/duo/games/words";
import { peekDuo, readMoves, refresh, sendLive, setPlace, showAtOnce } from "@/lib/duo/store";
import type { Game, GameKind, Move } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { withViewTransition } from "@/lib/viewTransition";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { nextTabId } from "../Segments";
import type { BeanProps, Face } from "./Bean";
import { GameArt } from "./games/art";
import { Deck, Race, Shelf, type Seat } from "./games/Arena";
import { End, useEnded } from "./games/End";
import { Table } from "./games/Table";
import { useThrow } from "./games/Throw";
import { PokeButton } from "./Meet";
import { DrawBoard, Wall } from "./games/Draw";
import { DotsBoard, FourBoard, MeldBoard, PairsBoard, Road, TugBoard } from "./games/boards";
import { gameView, isKind, movesOf, setupOf } from "./games/view";
import { Over } from "./parts";
import { lookAt } from "./pea/stage";
import { toRead } from "./news";
import { useUs, type Us } from "./useUs";

const Know = dynamic(() => import("./games/Know").then((m) => m.Know), { ssr: false });
const Lines = dynamic(() => import("./games/Lines").then((m) => m.Lines), { ssr: false });
const WaveBoard = dynamic(() => import("./games/Wave").then((m) => m.WaveBoard), { ssr: false });
const CorpseBoard = dynamic(() => import("./games/Corpse").then((m) => m.CorpseBoard), { ssr: false });
const WordLockBoard = dynamic(() => import("./games/WordLock").then((m) => m.WordLockBoard), { ssr: false });
const HeartsBoard = dynamic(() => import("./games/Hearts").then((m) => m.HeartsBoard), { ssr: false });
const SnapBoard = dynamic(() => import("./games/Snap").then((m) => m.SnapBoard), { ssr: false });
const FlipBoard = dynamic(() => import("./games/Flip").then((m) => m.FlipBoard), { ssr: false });

const KINDS: { k: GameKind; tone: string }[] = [
  { k: "draw", tone: "u-coral" }, { k: "four", tone: "u-blue" }, { k: "tug", tone: "u-skybg" }, { k: "meld", tone: "u-sun" },
  { k: "dots", tone: "u-mist" }, { k: "pairs", tone: "u-blue" }, { k: "know", tone: "u-coral" }, { k: "lines", tone: "u-sun" },
  { k: "wave", tone: "u-skybg" }, { k: "corpse", tone: "u-sun" }, { k: "wordlock", tone: "u-mist" }, { k: "hearts", tone: "u-coral" },
  { k: "snap", tone: "u-blue" }, { k: "flip", tone: "u-skybg" },
];
const NEW_KINDS = new Set<GameKind>(["lines", "wave", "corpse", "wordlock", "hearts", "snap", "flip"]);

export function Play() {
  const us = useUs();
  const { s, w, lang, dir } = us;
  const ar = lang === "ar";
  const open = useGame();
  const [filter, setFilter] = useState<ArcadeFilter>("all");
  useEffect(() => {
    const g = new URLSearchParams(window.location.search).get("g");
    if (isKind(g)) openGame(g);
    if (g) window.history.replaceState(window.history.state, "", "/play");
  }, []);
  const live = (k: GameKind) => s.games.find((x) => x.kind === k && !x.over_at) ?? s.games.find((x) => x.kind === k && toRead(x));
  const at = s.here.on && isKind(s.here.place) ? s.here.place : null;
  const rank = (k: GameKind) => { if (k === at) return 3; const g = live(k); return g ? (g.over_at || gameView(s, g).mine ? 2 : 1) : 0; };
  const isNew = (k: GameKind) => NEW_KINDS.has(k) && !s.games.some((x) => x.kind === k);
  const last = (k: GameKind) => live(k)?.moved_at ?? s.games.find((x) => x.kind === k)?.moved_at ?? "";
  const sorted = KINDS.map((x) => x.k).sort((a, b) => rank(b) - rank(a) || Number(isNew(b)) - Number(isNew(a)) || last(b).localeCompare(last(a)));
  const [lead] = sorted;
  const on = KINDS.map((x) => x.k).filter((k) => rank(k) > 0).sort((a, b) => rank(b) - rank(a) || last(b).localeCompare(last(a)));
  const activeTurnKinds = new Set<GameKind>(KINDS.map((x) => x.k).filter((k) => rank(k) >= 2));
  const seats: Seat[] = (on.length ? on : [lead]).map((k) => ({ k, g: live(k), join: k === at, mine: k === at || rank(k) === 2 }));
  const shelfPool = filter === "all" ? sorted.filter((k) => !seats.some((x) => x.k === k)) : sorted;
  const filteredShelf = filterArcadeGames(shelfPool, filter, activeTurnKinds);
  const screen = open && s.phase === "paired" && (open === "know" ? <Know us={us} close={() => openGame(null)} /> : open === "lines" ? <Lines us={us} close={() => openGame(null)} /> : <GameScreen key={open} us={us} kind={open} close={() => openGame(null)} />);
  const tabs: [ArcadeFilter, string][] = [
    ["all", ar ? "الكل" : "All"],
    ["turn", ar ? `دورك (${activeTurnKinds.size})` : `Your turn (${activeTurnKinds.size})`],
    ["versus", ar ? "تحدي" : "Versus"],
    ["coop", ar ? "تعاوني" : "Co-op"],
  ];
  return (
    <div className="u u-pad u-top pl" style={{ paddingBottom: "var(--u-dock-clear)" }}>
      <h1 className="sr-only">{w("tab.play")}</h1>
      <Race us={us} />
      <div
        className="st-arcade-tabs no-scrollbar"
        role="group"
        aria-label={ar ? "تصفية الألعاب" : "Filter games"}
        onKeyDown={(e) => {
          const ids = tabs.map(([id]) => id);
          const next = nextTabId(ids, filter, e.key, dir === "rtl");
          if (next) {
            e.preventDefault();
            vibrate("tick");
            withViewTransition(() => setFilter(next));
          }
        }}
      >
        {tabs.map(([id, label]) => (
          <button key={id} type="button" data-paper aria-pressed={filter === id} onClick={() => { vibrate("tick"); withViewTransition(() => setFilter(id)); }}>
            {label}
          </button>
        ))}
      </div>
      {filter === "all" && <Deck us={us} seats={seats} />}
      {filteredShelf.length > 0 ? (
        <Shelf us={us} kinds={filteredShelf} tone={(k) => KINDS.find((x) => x.k === k)!.tone} fresh={isNew} />
      ) : (
        <p className="u-quiet" style={{ textAlign: "center", paddingBlock: 28 }}>{ar ? "لا توجد ألعاب هنا حالياً" : "No games waiting here right now"}</p>
      )}
      {screen}
    </div>
  );
}

function GameScreen({ us, kind, close }: { us: Us; kind: Exclude<GameKind, "know" | "lines">; close: () => void }) {
  const { s, w, wt, myRole, theirRole, tryIt, lang } = us;
  const ar = lang === "ar";
  const [pickedId, setId] = useState<string | null>(() => (s.games.find((g) => g.kind === kind && !g.over_at) ?? null)?.id ?? null);
  const live = s.games.find((g) => g.kind === kind && !g.over_at);
  const g = s.games.find((x) => x.id === (pickedId ?? live?.id)) ?? live;
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const [extra, setExtra] = useState<Move[]>([]);
  useEffect(() => {
    setPlace(kind);
    return () => setPlace(null);
  }, [kind]);

  const played = s.moves.filter((m) => m.game_id === g?.id).length + extra.length;
  useEffect(() => {
    if (!played) return;
    const t = setTimeout(() => lookAt(document.querySelector(".u-game [data-last]"), 1.5), 120);
    return () => clearTimeout(t);
  }, [played]);

  const thrown = useThrow(us, s.here.on && s.here.place === kind);
  const [look, setLook] = useState(false);
  const [tape, setTape] = useState<number | null>(null);
  useEffect(() => {
    if (tape === null) return;
    const id = setTimeout(() => { if (tape >= played) setTape(null); else { vibrate("tick"); setTape(tape + 1); } }, tape >= played ? 600 : Math.max(160, Math.min(520, 12_000 / Math.max(1, played))));
    return () => clearTimeout(id);
  }, [tape, played]);

  const begin = () => void tryIt(async () => {
    try {
      const made = await rpc<Game>("game_new", { p_kind: kind });
      if (!peekDuo().games.some((x) => x.id === made.id)) showAtOnce({ games: [made, ...peekDuo().games] });
      refresh(["games", "moves"], 0);
      setId(made.id);
      setExtra([]);
      setLook(false);
      setTape(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/check|constraint|duo_games/i.test(msg)) {
        toast("⚠️", ar ? "نفذ تحديث SQL أولاً لتفعيل الألعاب الجديدة" : "Apply the latest SQL migration to enable this new game", 4500);
      } else {
        throw e;
      }
    }
  });

  const settled = g && !g.over_at && extra.every((e) => s.moves.some((m) => m.game_id === e.game_id && m.n === e.n)) ? gameView(s, g) : null;
  const open_ = settled?.over ? g!.id : null, wonBy = settled?.winner ?? null;
  const [sureForfeit, setSureForfeit] = useState(false);
  useEffect(() => { setSureForfeit(false); }, [g?.id, g?.over_at, open_]);
  useEffect(() => {
    if (!sureForfeit) return;
    const id = setTimeout(() => setSureForfeit(false), 3500);
    return () => clearTimeout(id);
  }, [sureForfeit]);
  useEffect(() => {
    if (!open_) return;
    const id = setTimeout(() => void rpc("game_over", { p_game: open_, p_winner: wonBy }).then(() => refresh(["games", "posts"], 0)).catch(() => {}), 900);
    return () => clearTimeout(id);
  }, [open_, wonBy]);
  const ended = useEnded(g ? (g.over_at || gameView(extra.length ? { ...s, moves: [...s.moves, ...extra.filter((e) => !s.moves.some((m) => m.game_id === e.game_id && m.n === e.n))] } : s, g).over ? g.id : null) : null);

  if (!g) {
    return (
      <Over title={w(`game.${kind}`)} tone="u-skybg" onClose={close}>
        <div className="u-pad u-stack" style={{ marginBlock: "auto", justifyItems: "center", paddingBottom: 48 }}>
          <GameArt kind={kind} size={168} />
          {kind === "tug" && <p style={{ textAlign: "center" }}>{w("tug.rule")}</p>}
          {kind === "meld" && <p style={{ textAlign: "center" }}>{w("meld.rule")}</p>}
          <button data-paper className="u-btn" onClick={begin}>{w("play.start")}</button>
        </div>
      </Over>
    );
  }

  const known = s.moves.filter((m) => m.game_id === g.id);
  const more = extra.filter((e) => e.game_id === g.id && !known.some((m) => m.n === e.n));
  const state = more.length ? { ...s, moves: [...s.moves, ...more] } : s;
  const moves = movesOf(state, g);
  const setup = setupOf(s, g);
  const view = gameView(state, g);
  const over = view.over || !!g.over_at;
  const winner = view.over ? view.winner : g.winner;

  const play = (move: Record<string, unknown>, quiet = false) => {
    const n = moves.length;
    const mine: Move = { game_id: g.id, n, user_id: s.me, move, at: new Date().toISOString() };
    setExtra((x) => [...x, mine]);
    vibrate("tap");
    if (!("strokes" in move) && kind !== "tug") sendLive("move", { game: g.id, n, move });
    void tryIt(async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        toast("📶", ar ? "تم حفظ النقلة محلياً حتى يرجع النت" : "Queued locally until back online");
        return;
      }
      const put = (at: number) => rpc<boolean>("game_move", { p_game: g.id, p_n: at, p_move: move, p_quiet: quiet });
      let ok = await put(n);
      let seen = state.moves;
      for (let i = 0; !ok && kind === "tug" && i < 5; i++) {
        seen = await readMoves(g.id);
        ok = await put(seen.length);
      }
      for (let i = 0; !ok && kind !== "tug" && i < 4; i++) {
        const there = await readMoves(g.id);
        if (there.length > n) break;
        await new Promise((r) => setTimeout(r, 350));
        ok = await put(n);
      }
      if (ok) {
        const mineNow = seen === state.moves ? mine : { ...mine, n: seen.length };
        const end = gameView({ ...state, moves: [...seen, mineNow] }, g);
        if (end.over) await rpc("game_over", { p_game: g.id, p_winner: end.winner });
      }
      refresh(["moves", "games", "posts"], 0);
      if (!ok) setExtra((x) => x.filter((m) => m !== mine));
    }).then((ok) => !ok && navigator.onLine && setExtra((x) => x.filter((m) => m !== mine)));
  };

  const forfeit = () => {
    if (!g || over) return;
    vibrate("warn");
    void tryIt(async () => {
      // Not duo_game_forfeit: only game_over also tells the other one, in the chat and with a push.
      await rpc("game_over", { p_game: g.id, p_winner: us.them?.user_id ?? null });
      refresh(["games", "posts"], 0);
    });
  };
  const onForfeitTap = () => {
    if (!g || over) return;
    if (!sureForfeit) {
      vibrate("tick");
      setSureForfeit(true);
      return;
    }
    setSureForfeit(false);
    forfeit();
  };

  const at = (user: string | null | undefined): number | null => {
    const side = user === setup.first ? 0 : 1;
    if (kind === "dots") return playDots(setup, moves).score[side];
    if (kind === "pairs") return playPairs(setup, moves).score[side];
    if (kind === "tug") return playTug(setup, moves).wins[side];
    if (kind === "flip") return playFlip(setup, moves).score[side];
    return null;
  };
  const drawn = kind === "draw" ? playDraw(setup, moves) : null;
  const score = drawn ? w("draw.score", { n: drawn.results.filter((r) => r.ok).length, of: Math.max(drawn.results.length, over ? DRAW_ROUNDS : 0) }) : null;
  const together = kind === "draw" || kind === "meld" || kind === "wave" || kind === "corpse" || kind === "snap";
  const face = (mine: boolean): Face => {
    if (over) return together ? (view.together ? "love" : "sad") : winner === null ? "wink" : (winner === s.me) === mine ? "laugh" : "cry";
    return view.mine === mine ? "look" : "calm";
  };
  const act = (mine: boolean): BeanProps["act"] =>
    over ? ((together ? view.together : winner !== null && (winner === s.me) === mine) ? { key: `end-${g.id}`, do: ["party", "dance"] } : undefined)
      : view.mine === mine ? { key: `turn-${moves.length}`, do: mine ? "nod" : "think" } : moves.length ? { key: `moved-${moves.length}`, do: "hop" } : undefined;
  const bean = (mine: boolean) => ({ face: face(mine), act: act(mine) });
  const props = { us: { ...us, s: state }, g, setup, moves, myTurn: view.mine && !over && !more.length, play, slot, over, bean, ...(tape !== null && { moves: moves.slice(0, tape) }) };
  const Board = {
    four: FourBoard, dots: DotsBoard, pairs: PairsBoard, draw: DrawBoard, meld: MeldBoard, tug: TugBoard,
    wave: WaveBoard, corpse: CorpseBoard, wordlock: WordLockBoard, hearts: HeartsBoard, snap: SnapBoard, flip: FlipBoard,
  }[kind];
  const them = us.them?.user_id;
  const rematch = () => { if (!g.over_at) return void tryIt(async () => { await rpc("game_over", { p_game: g.id, p_winner: winner }); begin(); }); begin(); };
  const again = look ? <button data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={rematch}>{w("play.again")}</button> : <div style={{ minHeight: "3.75rem" }} />;

  if (over && ended && !look) {
    const winRole = winner === null ? null : winner === s.me ? myRole : theirRole;
    const title = together ? (kind === "meld" ? w("meld.won") : view.together ? w("post.game.both") : score ?? w("play.level")) : winner === null ? w("play.level") : winner === s.me ? w("play.won") : wt("play.lost");
    const tries = moves.length, others = s.games.filter((x) => x.kind === "meld" && x.over_at && x.moves > 0 && x.id !== g.id).map((x) => x.moves);
    const best = kind !== "meld" ? null : [w("meld.tries", { n: tries }), others.length ? (tries < Math.min(...others) ? w("meld.record") : w("meld.best", { n: Math.min(...others) })) : null].filter(Boolean).join(". ");
    return (
      <Over title={w(`game.${kind}`)} tone={`f-over ${winRole ? `f-${winRole}` : ""}`} right={thrown.button} onClose={close}>
        <End us={us} g={g} won={winRole} winner={winner} both={together ? view.together : null} title={title} sub={best}
          wall={kind === "draw" ? <Wall us={us} g={g} setup={setup} moves={moves} /> : kind === "meld" ? <Road us={us} g={g} rounds={playMeld(setup, moves).round + 1} /> : undefined}
          asked={!!live && live.id !== g.id} onAgain={rematch} onBoard={() => setLook(true)} />
        {thrown.air}
      </Over>
    );
  }
  const replay = look && canReplayGame(kind, played)
    ? tape === null
      ? <button className="u-round" data-paper aria-label={w("play.replay")} onClick={() => { vibrate("tap"); setTape(initialReplayStep(kind)); }}><Icon name="undo" className="size-6" /></button>
      : <button type="button" className="u-chip u-mist" data-paper aria-label={ar ? "إيقاف الإعادة" : "Stop replay"} onClick={() => { vibrate("tick"); setTape(null); }}><span className="u-num" dir="ltr">{Math.min(tape, played)}/{played}</span> ✕</button>
    : null;
  const bell = replay ?? (!over && !view.mine && moves.length > 0 && !more.length && !s.here.on ? <PokeButton us={us} id={g.id} /> : thrown.button ?? undefined);
  const forfeitLabel = sureForfeit ? (ar ? "أكيد الاستسلام؟" : "Confirm forfeit?") : w("play.forfeit");
  const forfeitStyle = sureForfeit ? { color: "var(--u-coral)", fontWeight: 800 } : undefined;
  const forfeitBtn = (marginTop?: number) => (
    <button type="button" data-paper className="u-btn u-btn-soft u-btn-sm" style={marginTop ? { marginTop, ...forfeitStyle } : forfeitStyle} onClick={onForfeitTap}>
      {forfeitLabel}
    </button>
  );
  if (kind === "four" || kind === "dots" || kind === "pairs" || kind === "flip") {
    const on = (mine: boolean) => (over ? winner === null || (winner === s.me) === mine : view.mine === mine);
    return (
      <Over title={w(`game.${kind}`)} tone={`g-over g-top-${theirRole} ${on(false) ? "g-top-on" : ""}`} right={bell} onClose={close}>
        <Table slot={setSlot} foot={over ? again : forfeitBtn()}
          them={{ role: theirRole, on: on(false), score: at(them), says: over ? (winner === them ? wt("play.lost") : null) : view.mine ? null : wt("play.theirs"), bean: bean(false) }}
          me={{ role: myRole, on: on(true), score: at(s.me), says: over ? (winner === null ? w("play.level") : winner === s.me ? w("play.won") : null) : view.mine ? w("play.yours") : null, bean: bean(true) }}>
          <Board {...props} />
        </Table>
        {thrown.air}
      </Over>
    );
  }
  return (
    <Over title={w(`game.${kind}`)} tone="u-skybg" right={bell} onClose={close}>
      <div className="u-game" style={{ width: "100%" }}>
        <Board {...props} />
        {!over && forfeitBtn(12)}
        {over && look && (
          <div className="u-foot g-end">
            {kind !== "meld" && <p className="u-h" style={{ textAlign: "center" }}>{kind === "draw" ? score : winner === null ? w("play.level") : winner === s.me ? w("play.won") : wt("play.lost")}</p>}
            {again}
          </div>
        )}
      </div>
      {thrown.air}
    </Over>
  );
}
export const seatOf = userOf;
