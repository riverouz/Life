"use client";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/duo/client";
import { userOf } from "@/lib/duo/games/types";
import { playDots } from "@/lib/duo/games/dots";
import { playPairs } from "@/lib/duo/games/pairs";
import { playTug } from "@/lib/duo/games/tug";
import { DRAW_ROUNDS, playDraw } from "@/lib/duo/games/words";
import { readMoves, refresh, setPlace } from "@/lib/duo/store";
import type { Game, GameKind, Move } from "@/lib/duo/types";
import { vibrate } from "../ui";
import { Bean, Duo, type BeanProps, type Face } from "./Bean";
import { GameArt } from "./games/art";
import { DotsBoard, DrawBoard, FourBoard, MeldBoard, PairsBoard, TugBoard } from "./games/boards";
import { gameView, movesOf, setupOf } from "./games/view";
import { Over } from "./parts";
import { lookAt } from "./pea/stage";
import { useUs, type Us } from "./useUs";

const KINDS: { k: GameKind; tone: string }[] = [
  { k: "draw", tone: "u-coral" }, { k: "four", tone: "u-blue" }, { k: "tug", tone: "u-skybg" }, { k: "meld", tone: "u-sun" }, { k: "dots", tone: "u-mist" }, { k: "pairs", tone: "u-blue" },
];
const isKind = (x: string | null): x is GameKind => KINDS.some(({ k }) => k === x);

export function Play() {
  const us = useUs();
  const { s, w, wt } = us;
  const [open, setOpen] = useState<GameKind | null>(null);
  // A push or a tile lands straight in its game.
  useEffect(() => {
    const g = new URLSearchParams(window.location.search).get("g");
    if (isKind(g)) setTimeout(() => setOpen(g), 0);
    if (g) window.history.replaceState(window.history.state, "", "/play");
  }, []);
  const wins = (k: GameKind, me: boolean) => s.games.filter((g) => g.kind === k && g.winner && (g.winner === s.me) === me).length;
  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "8rem" }}>
      <div className="u-playtop">
        <h1 className="u-big" style={{ fontSize: "calc(2.75rem * var(--zh))", marginBlock: "0.75rem 1.25rem" }}>{w("tab.play")}</h1>
        <Duo box={{ cx: 0, cy: 82, w: 300, h: 176 }} left={us.dir === "rtl" ? us.myRole : us.theirRole} right={us.dir === "rtl" ? us.theirRole : us.myRole} home={60} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {KINDS.map(({ k, tone }) => {
          const g = s.games.find((x) => x.kind === k && !x.over_at);
          const mine = g && gameView(s, g).mine;
          const [a, b] = [wins(k, false), wins(k, true)];
          return (
            <button key={k} data-mine={!!mine} className={`u-tile ${tone}`} style={{ minHeight: "12rem", display: "flex", flexDirection: "column", alignItems: "flex-start" }} onClick={() => setOpen(k)}>
              {k === "tug" ? <Duo className="u-tiletug" box={{ cx: 0, cy: 74, w: 330, h: 176 }} left={us.dir === "rtl" ? us.myRole : us.theirRole} right={us.dir === "rtl" ? us.theirRole : us.myRole} pull={0} moments={false} /> : <GameArt kind={k} size={76} />}
              <span className="u-grow" />
              <h2 className="u-h2">{w(`game.${k}`)}</h2>
              <small style={mine ? { fontWeight: 800 } : undefined}>{g ? (mine ? w("play.yours") : wt("play.theirs")) : a + b > 0 ? <bdi className="u-num" dir={us.dir}>{a} : {b}</bdi> : w("play.start")}</small>
            </button>
          );
        })}
      </div>
      {open && s.phase === "paired" && <GameScreen key={open} us={us} kind={open} close={() => setOpen(null)} />}
    </div>
  );
}

function GameScreen({ us, kind, close }: { us: Us; kind: GameKind; close: () => void }) {
  const { s, w, wt, myRole, theirRole, tryIt } = us;
  // Stays on the game that was open when it ended, so the result can be seen.
  const [id, setId] = useState<string | null>(() => (s.games.find((g) => g.kind === kind && !g.over_at) ?? null)?.id ?? null);
  const live = s.games.find((g) => g.kind === kind && !g.over_at);
  if (!id && live) setId(live.id);
  const g = s.games.find((x) => x.id === id) ?? live;
  const [extra, setExtra] = useState<Move[]>([]); // my move, shown before the server answers
  useEffect(() => {
    setPlace(kind);
    return () => setPlace(null);
  }, [kind]);

  // Everyone looks at the piece that was just played.
  const played = s.moves.filter((m) => m.game_id === g?.id).length + extra.length;
  useEffect(() => {
    if (!played) return;
    const t = setTimeout(() => lookAt(document.querySelector(".u-game [data-last]"), 1.5), 120);
    return () => clearTimeout(t);
  }, [played]);

  const begin = () => void tryIt(async () => {
    const made = await rpc<Game>("game_new", { p_kind: kind });
    refresh(["games", "moves"], 0);
    setId(made.id);
    setExtra([]);
  });
  if (!g) {
    return (
      <Over title={w(`game.${kind}`)} tone="u-skybg" onClose={close}>
        <div className="u-pad u-stack" style={{ marginBlock: "auto", justifyItems: "center", paddingBottom: 48 }}>
          <GameArt kind={kind} size={168} />
          {kind === "tug" && <p style={{ textAlign: "center" }}>{w("tug.rule")}</p>}
          {kind === "meld" && <p style={{ textAlign: "center" }}>{w("meld.rule")}</p>}
          <button className="u-btn" onClick={begin}>{w("play.start")}</button>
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
    void tryIt(async () => {
      const put = (at: number) => rpc<boolean>("game_move", { p_game: g.id, p_n: at, p_move: move, p_quiet: quiet });
      let ok = await put(n);
      let seen = state.moves;
      // Tug counts land from both phones in the same second. The later one reads the other's and goes in behind it.
      for (let i = 0; !ok && kind === "tug" && i < 5; i++) {
        seen = await readMoves(g.id);
        ok = await put(seen.length);
      }
      if (ok) {
        const mineNow = seen === state.moves ? mine : { ...mine, n: seen.length };
        const end = gameView({ ...state, moves: [...seen, mineNow] }, g);
        if (end.over) await rpc("game_over", { p_game: g.id, p_winner: end.winner });
      }
      refresh(["moves", "games", "posts"], 0);
      if (!ok) setExtra((x) => x.filter((m) => m !== mine));
    }).then((ok) => !ok && setExtra((x) => x.filter((m) => m !== mine)));
  };

  const at = (user: string | null | undefined): number | null => {
    const side = user === setup.first ? 0 : 1;
    if (kind === "dots") return playDots(setup, moves).score[side];
    if (kind === "pairs") return playPairs(setup, moves).score[side];
    if (kind === "tug") return playTug(setup, moves).wins[side];
    return null;
  };
  const drawn = kind === "draw" ? playDraw(setup, moves) : null;
  const score = drawn ? w("draw.score", { n: drawn.results.filter((r) => r.ok).length, of: Math.max(drawn.results.length, over ? DRAW_ROUNDS : 0) }) : null;
  const together = kind === "draw" || kind === "meld";
  const face = (mine: boolean): Face => {
    if (over) return together ? (view.together ? "love" : "sad") : winner === null ? "wink" : (winner === s.me) === mine ? "laugh" : "cry";
    return "calm";
  };
  // Each seat plays along: it thinks while it's its turn, celebrates or cries at the end.
  const act = (mine: boolean): BeanProps["act"] =>
    over ? ((together ? view.together : winner !== null && (winner === s.me) === mine) ? { key: `end-${g.id}`, do: ["party", "dance"] } : undefined)
      : view.mine === mine ? { key: `turn-${moves.length}`, do: mine ? "nod" : "think" } : moves.length ? { key: `moved-${moves.length}`, do: "hop" } : undefined;
  const props = { us: { ...us, s: state }, g, setup, moves, myTurn: view.mine && !over && !more.length, play };
  const Board = { four: FourBoard, dots: DotsBoard, pairs: PairsBoard, draw: DrawBoard, meld: MeldBoard, tug: TugBoard }[kind];
  const them = us.them?.user_id;
  return (
    <Over title={w(`game.${kind}`)} tone="u-skybg" onClose={close}>
      <div className="u-game">
        {kind !== "tug" && (
          <div className="u-seats">
            <span className="u-seat" data-off={!over && view.mine}><Bean role={theirRole} face={face(false)} look={3} touch act={act(false)} /></span>
            <span className="u-between">
              {at(them) !== null && <b className="u-big u-num" dir={us.dir}>{at(them)} : {at(s.me)}</b>}
              {!over && !together && <span>{view.mine ? w("play.yours") : wt("play.theirs")}</span>}
              {drawn && !over && <span>{w("draw.of", { n: Math.min(drawn.round + 1, DRAW_ROUNDS), of: DRAW_ROUNDS })}</span>}
            </span>
            <span className="u-seat" data-off={!over && !view.mine}><Bean role={myRole} face={face(true)} look={-3} touch act={act(true)} /></span>
          </div>
        )}
        {kind === "tug" && <p className="u-big u-num" style={{ textAlign: "center", fontSize: "calc(3.5rem * var(--zh))", paddingTop: 8 }}><span dir={us.dir}>{at(them)} : {at(s.me)}</span></p>}
        <Board {...props} />
        {over ? (
          <div className="u-foot">
            <p className="u-h" style={{ textAlign: "center" }}>{together ? (kind === "draw" ? score : "") : winner === null ? w("play.level") : winner === s.me ? w("play.won") : wt("play.lost")}</p>
            <button className="u-btn" onClick={() => { if (!g.over_at) return void tryIt(async () => { await rpc("game_over", { p_game: g.id, p_winner: winner }); begin(); }); begin(); }}>{w("play.again")}</button>
          </div>
        ) : null}
      </div>
    </Over>
  );
}
export const seatOf = userOf;
