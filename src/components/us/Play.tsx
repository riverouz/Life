"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/duo/client";
import { openGame, useGame } from "@/lib/duo/overlay";
import { userOf } from "@/lib/duo/games/types";
import { playDots } from "@/lib/duo/games/dots";
import { playPairs } from "@/lib/duo/games/pairs";
import { playTug } from "@/lib/duo/games/tug";
import { DRAW_ROUNDS, playDraw, playMeld } from "@/lib/duo/games/words";
import { peekDuo, readMoves, refresh, sendLive, setPlace, showAtOnce } from "@/lib/duo/store";
import type { Game, GameKind, Move } from "@/lib/duo/types";
import { useNext } from "@/lib/next";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { Bean, type BeanProps, type Face } from "./Bean";
import { GameArt } from "./games/art";
import { Deck, Race, Shelf, type Seat } from "./games/Arena";
import { End, useEnded } from "./games/End";
import { Preview } from "./games/Preview";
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

/** Forty-eight questions and more: they come with the game. */
const Know = dynamic(() => import("./games/Know").then((m) => m.Know), { ssr: false });
/** Its stories and pictures come when they're wanted, not with the rest of Life. */
const Lines = dynamic(() => import("./games/Lines").then((m) => m.Lines), { ssr: false });

const KINDS: { k: GameKind; tone: string }[] = [
  { k: "draw", tone: "u-coral" }, { k: "four", tone: "u-blue" }, { k: "tug", tone: "u-skybg" }, { k: "meld", tone: "u-sun" }, { k: "dots", tone: "u-mist" }, { k: "pairs", tone: "u-blue" }, { k: "know", tone: "u-coral" }, { k: "lines", tone: "u-sun" },
];

export function Play() {
  const us = useUs();
  const { s, w, wt, myRole, theirRole } = us;
  const open = useGame();
  // A push or a tile lands straight in its game.
  useEffect(() => {
    const g = new URLSearchParams(window.location.search).get("g");
    if (isKind(g)) openGame(g);
    if (g) window.history.replaceState(window.history.state, "", "/play");
  }, []);
  // A story that is ready to be read waits like a move does.
  const live = (k: GameKind) => s.games.find((x) => x.kind === k && !x.over_at) ?? s.games.find((x) => x.kind === k && toRead(x));
  const wins = (me: boolean, k?: GameKind) => s.games.filter((g) => (!k || g.kind === k) && g.winner && (g.winner === s.me) === me).length;
  // The game they are sitting at right now comes before everything.
  const at = s.here.on && isKind(s.here.place) ? s.here.place : null;
  // Then the game that waits for me, then the one that waits for them, then the last one played.
  const rank = (k: GameKind) => { if (k === at) return 3; const g = live(k); return g ? (g.over_at || gameView(s, g).mine ? 2 : 1) : 0; };
  // A game neither has ever opened stands right after those, with a word that says so.
  const isNew = (k: GameKind) => k === "lines" && !s.games.some((x) => x.kind === k);
  const last = (k: GameKind) => live(k)?.moved_at ?? s.games.find((x) => x.kind === k)?.moved_at ?? "";
  const [lead, ...rest] = KINDS.map((x) => x.k).sort((a, b) => rank(b) - rank(a) || Number(isNew(b)) - Number(isNew(a)) || last(b).localeCompare(last(a)));
  const g = live(lead);
  const join = lead === at, mine = join || rank(lead) === 2;
  const [theirWins, myWins] = [wins(false), wins(true)];
  const played = theirWins + myWins > 0;
  // Sat at, waiting for me, waiting for them: those are on the table. With none on, the one played last stands ready.
  const on = KINDS.map((x) => x.k).filter((k) => rank(k) > 0).sort((a, b) => rank(b) - rank(a) || last(b).localeCompare(last(a)));
  const seats: Seat[] = (on.length ? on : [lead]).map((k) => ({ k, g: live(k), join: k === at, mine: k === at || rank(k) === 2 }));
  const next = useNext();
  const screen = open && s.phase === "paired" && (open === "know" ? <Know us={us} close={() => openGame(null)} /> : open === "lines" ? <Lines us={us} close={() => openGame(null)} /> : <GameScreen key={open} us={us} kind={open} close={() => openGame(null)} />);
  if (next) return (
    <div className="u u-pad u-top pl" style={{ paddingBottom: "var(--u-dock-clear)" }}>
      <h1 className="sr-only">{w("tab.play")}</h1>
      <Race us={us} />
      <Deck us={us} seats={seats} />
      <Shelf us={us} kinds={[lead, ...rest].filter((k) => !seats.some((x) => x.k === k))} tone={(k) => KINDS.find((x) => x.k === k)!.tone} fresh={isNew} />
      {screen}
    </div>
  );
  const mood = (d: number): Face => (!played ? "happy" : d > 0 ? "laugh" : d < 0 ? "grumpy" : "wink");
  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "var(--u-dock-clear)" }}>
      <h1 className="sr-only">{w("tab.play")}</h1>
      <div className="y-score">
        <Bean role={theirRole} face={mood(theirWins - myWins)} look={3} touch />
        {played ? <b className="u-big u-num" dir={us.dir} aria-label={`${us.name} ${theirWins}, ${w("you")} ${myWins}`}>{theirWins} : {myWins}</b> : <b className="u-h">{w("tab.play")}</b>}
        <Bean role={myRole} face={mood(myWins - theirWins)} look={-3} touch />
      </div>
      <button className="y-lead" data-role={!g || mine ? myRole : theirRole} onClick={() => openGame(lead)}>
        <Preview us={us} kind={lead} g={g} />
        <span className="y-foot"><span className="u-h">{w(`game.${lead}`)}</span><span className="y-go">{join ? w("chat.join") : g ? (mine ? w(g.over_at ? "lines.read" : "play.yours") : wt("play.theirs")) : w("play.start")}</span></span>
        {join && <span className="y-here u-pop u-live"><Bean role={theirRole} face="happy" size={52} bust /></span>}
      </button>
      <div className="y-six">
        {rest.map((k) => {
          const waits = rank(k) === 2;
          return (
            <button key={k} className={KINDS.find((x) => x.k === k)!.tone} onClick={() => openGame(k)}>
              <GameArt kind={k} size={54} /><b>{w(`game.${k}`)}</b>
              {isNew(k) && <small data-role={myRole}>{w("chat.new")}</small>}
              {rank(k) > 0 && <small data-role={waits ? myRole : theirRole}>{waits ? w(live(k)?.over_at ? "lines.read" : "play.yours") : wt("play.theirs")}</small>}
            </button>
          );
        })}
        <button className="u-mist y-any" onClick={() => { vibrate("confirm"); const free = rest.filter((k) => !live(k)); const from = free.length ? free : rest; openGame(from[Math.floor(Math.random() * from.length)]); }}><Icon name="dice" className="size-12" /><b>{w("play.any")}</b></button>
      </div>
      {screen}
    </div>
  );
}

function GameScreen({ us, kind, close }: { us: Us; kind: Exclude<GameKind, "know" | "lines">; close: () => void }) {
  const { s, w, wt, myRole, theirRole, tryIt } = us;
  // Stays on the game that was open when it ended, so the result can be seen.
  const [id, setId] = useState<string | null>(() => (s.games.find((g) => g.kind === kind && !g.over_at) ?? null)?.id ?? null);
  const live = s.games.find((g) => g.kind === kind && !g.over_at);
  if (!id && live) setId(live.id);
  const g = s.games.find((x) => x.id === id) ?? live;
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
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

  const thrown = useThrow(us, s.here.on && s.here.place === kind);
  const [look, setLook] = useState(false); // back at the board after the end
  const [tape, setTape] = useState<number | null>(null); // the whole game once more, up to this move
  useEffect(() => {
    if (tape === null) return;
    const id = setTimeout(() => { if (tape >= played) setTape(null); else { vibrate("tick"); setTape(tape + 1); } }, tape >= played ? 600 : Math.max(160, Math.min(520, 12_000 / played)));
    return () => clearTimeout(id);
  }, [tape, played]);
  const begin = () => void tryIt(async () => {
    const made = await rpc<Game>("game_new", { p_kind: kind });
    // On the screen at once, without a gap between the two games.
    if (!peekDuo().games.some((x) => x.id === made.id)) showAtOnce({ games: [made, ...peekDuo().games] });
    refresh(["games", "moves"], 0);
    setId(made.id);
    setExtra([]);
    setLook(false);
    setTape(null);
  });
  // The rules say it is finished and the server doesn't know: a last guess has nobody to say so, and a signal can go
  // right after the winning move. Either phone may close it, the first one counts.
  const settled = g && !g.over_at && extra.every((e) => s.moves.some((m) => m.game_id === e.game_id && m.n === e.n)) ? gameView(s, g) : null, open_ = settled?.over ? g!.id : null, wonBy = settled?.winner ?? null;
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
    // Straight onto their board. A drawing they weren't watching is too long for that and comes from the server.
    if (!("strokes" in move) && kind !== "tug") sendLive("move", { game: g.id, n, move });
    void tryIt(async () => {
      const put = (at: number) => rpc<boolean>("game_move", { p_game: g.id, p_n: at, p_move: move, p_quiet: quiet });
      let ok = await put(n);
      let seen = state.moves;
      // Tug counts land from both phones in the same second. The later one reads the other's and goes in behind it.
      for (let i = 0; !ok && kind === "tug" && i < 5; i++) {
        seen = await readMoves(g.id);
        ok = await put(seen.length);
      }
      // Answered before their own move had reached the server: it gets there in a moment, and mine goes in behind it.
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
    return view.mine === mine ? "look" : "calm";
  };
  // Each seat plays along: it thinks while it's its turn, celebrates at the end.
  const act = (mine: boolean): BeanProps["act"] =>
    over ? ((together ? view.together : winner !== null && (winner === s.me) === mine) ? { key: `end-${g.id}`, do: ["party", "dance"] } : undefined)
      : view.mine === mine ? { key: `turn-${moves.length}`, do: mine ? "nod" : "think" } : moves.length ? { key: `moved-${moves.length}`, do: "hop" } : undefined;
  const bean = (mine: boolean) => ({ face: face(mine), act: act(mine) });
  const props = { us: { ...us, s: state }, g, setup, moves, myTurn: view.mine && !over && !more.length, play, slot, over, bean, ...(tape !== null && { moves: moves.slice(0, tape) }) };
  const Board = { four: FourBoard, dots: DotsBoard, pairs: PairsBoard, draw: DrawBoard, meld: MeldBoard, tug: TugBoard }[kind];
  const them = us.them?.user_id;
  const rematch = () => { if (!g.over_at) return void tryIt(async () => { await rpc("game_over", { p_game: g.id, p_winner: winner }); begin(); }); begin(); };
  // Coming back from the end to look at the board leaves the rematch within reach.
  const again = look ? <button className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={rematch}>{w("play.again")}</button> : <div style={{ minHeight: "3.75rem" }} />;
  if (over && ended && !look) {
    const winRole = winner === null ? null : winner === s.me ? myRole : theirRole;
    const title = together ? (kind === "meld" ? w("meld.won") : view.together ? w("post.game.both") : score) : winner === null ? w("play.level") : winner === s.me ? w("play.won") : wt("play.lost");
    // Fewer tries than ever before is worth a word.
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
  // Their turn: a bell for them, unless they're sitting here already.
  const replay = look && tape === null && (kind === "four" || kind === "dots" || kind === "pairs") ? <button className="u-round" aria-label={w("play.replay")} onClick={() => { vibrate("tap"); setTape(kind === "dots" ? 1 : 0); }}><Icon name="undo" className="size-6" /></button> : null;
  const bell = replay ?? (!over && !view.mine && moves.length > 0 && !more.length && !s.here.on ? <PokeButton us={us} id={g.id} /> : thrown.button ?? undefined);
  if (kind === "four" || kind === "dots" || kind === "pairs") {
    // At the end the winner's half stays lit; a level game lights both.
    const on = (mine: boolean) => (over ? winner === null || (winner === s.me) === mine : view.mine === mine);
    return (
      <Over title={w(`game.${kind}`)} tone={`g-over g-top-${theirRole} ${on(false) ? "g-top-on" : ""}`} right={bell} onClose={close}>
        <Table slot={setSlot} foot={over ? again : undefined}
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
      <div className="u-game">
        <Board {...props} />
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
