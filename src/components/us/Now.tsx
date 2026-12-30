"use client";
import Link from "next/link";
import { show } from "@/lib/duo/overlay";
import { questionText, type Question } from "@/lib/duo/questions";
import { partOf, revealState } from "@/lib/duo/rules";
import type { MealSlot, Reveal, Role } from "@/lib/duo/types";
import { useDayCheckin, usePrefs } from "@/lib/hooks";
import { clock, openLog } from "@/lib/log";
import { Icon } from "../Icon";
import { Bean, Cloche, type Face } from "./Bean";
import { CrumbArt } from "./cake/art";
import { GameArt } from "./games/art";
import { myMoves } from "./news";
import { Photo, PickPhoto } from "./parts";
import type { Us } from "./useUs";

/** The first card on Home, as wide as the phone, and the small ones that wait under it. */

const toneOf = (role: Role) => (role === "bride" ? "u-sun" : "u-blue");

// ------------------------------------------------------------------ the meal of the hour
/** Two plates in one card, theirs and mine. Mine opens the camera at once. */
export function PlateLead({ us, day, slot, r }: { us: Us; day: string; slot: MealSlot; r?: Reveal }) {
  const { s, w, wt, theirRole, myRole } = us;
  const st = revealState(r, s.me);
  const go = () => show({ k: "plate", day, slot });
  const [theirs, mine] = [partOf(s.parts, r, us.them?.user_id), partOf(s.parts, r, s.me)];
  const theirIn = st === "theirs" || st === "open";
  return (
    <section data-card className="n-lead n-plates" aria-label={w(`slot.${slot}`)}>
      <button data-paper className={`n-half ${toneOf(theirRole)}`} onClick={go}>
        {st === "eaten" && !theirs ? <span className="n-dish"><CrumbArt size={96} /></span> : st === "open" || st === "eaten" ? <Photo path={theirs?.photo} className="n-photo" /> : (
          <span className="n-dish">
            {theirIn && <Bean role={theirRole} face="happy" look={3} size={68} bust className="u-over-lid" />}
            <Cloche role={theirRole} size={108} className={theirIn ? "" : "n-idle"} />
          </span>
        )}
        <b>{theirIn && st !== "open" ? wt("plate.theirs") : us.name}</b>
      </button>
      {st === "empty" || st === "theirs" ? (
        <PickPhoto camera className={`n-half ${toneOf(myRole)}`} label={w("plate.shoot")} onPick={(file) => show({ k: "plate", day, slot, file })}>
          <span className="n-dish"><span className={`n-cam n-cam-${myRole}`}><Icon name="camera" className="size-9" /></span></span>
          <b>{w("now.yours")}</b>
        </PickPhoto>
      ) : (
        <button data-paper className={`n-half ${toneOf(myRole)}`} onClick={go}>
          {st === "eaten" && !mine ? <span className="n-dish"><CrumbArt size={96} /></span> : st === "open" || st === "eaten" ? <Photo path={mine?.photo} className="n-photo" /> : (
            <span className="n-dish"><Bean role={myRole} face="wink" look={-3} size={68} bust className="u-over-lid" /><Cloche role={myRole} size={108} /></span>
          )}
          <b>{w("you")}</b>
        </button>
      )}
      <h2 className="n-tag">{w(`slot.${slot}`)}</h2>
    </section>
  );
}

export function PlateTile({ us, day, slot, r }: { us: Us; day: string; slot: MealSlot; r?: Reveal }) {
  const { s, w, wt, theirRole, myRole } = us;
  const st = revealState(r, s.me);
  return (
    <button data-paper className="u-tile u-sun n-tile" onClick={() => show({ k: "plate", day, slot })} data-news={st === "theirs" || undefined}>
      <span className="n-art">
        {st === "eaten" ? <CrumbArt size={92} /> : st === "open"
          ? <span className="n-duo"><Photo path={partOf(s.parts, r, us.them?.user_id)?.photo} /><Photo path={partOf(s.parts, r, s.me)?.photo} /></span>
          : <Cloche role={st === "mine" ? myRole : theirRole} size={78} up={st === "empty"} />}
      </span>
      <h2 className="u-h2">{w(`slot.${slot}`)}</h2>
      <small>{st === "open" ? w("plate.open") : st === "eaten" ? w("plate.eaten") : st === "mine" ? w("plate.wait") : st === "theirs" ? wt("plate.theirs") : w("plate.hide")}</small>
    </button>
  );
}

// ------------------------------------------------------------------ last night
/** Both nights as bars. Mine is a plus until it's noted, in the one place where things are noted. */
export function SleepLead({ us }: { us: Us }) {
  const { s, w, today, theirRole, myRole } = us;
  const sleepGoal = usePrefs().goals.sleep || 7;
  const mine = useDayCheckin(today)?.sleep;
  const theirs = Number(s.days.find((d) => d.user_id !== s.me && d.day === today)?.data.sleep) / 60 || null;
  const row = (role: Role, h: number | null | undefined, me: boolean) => (
    <span className="n-night">
      <Bean role={role} face={h ? (h >= sleepGoal ? "happy" : "calm") : "sleep"} size={60} bust />
      <span className="n-track" data-role={role}>
        {h ? <i style={{ width: `${Math.max(34, Math.min(100, h * 10))}%` }}><b className="u-num" dir="ltr">{clock(h)}</b></i> : me ? <i className="n-add"><Icon name="plus" className="size-8" /></i> : null}
      </span>
    </span>
  );
  return (
    <button data-paper className="n-lead n-sleep u-mist" onClick={() => openLog("sleep")}>
      <h2 className="u-h">{w("now.slept")}</h2>
      {row(myRole, mine, true)}
      {(theirs || s.phase === "paired") && row(theirRole, theirs, false)}
    </button>
  );
}

// ------------------------------------------------------------------ the question of the day
export function QuestionLead({ us, q, r }: { us: Us; q: Question; r?: Reveal }) {
  const { s, w, wt, lang, today, theirRole, myRole } = us;
  const st = revealState(r, s.me);
  const said = (user: string | null | undefined) => partOf(s.parts, r, user)?.body;
  const seated = (seat: string | null | undefined) => s.members.find((m) => String(m.seat) === seat);
  const words = (body: string | null | undefined) => (q.kind === "who" ? seated(body)?.name : body);
  const line = (role: Role, me: boolean) => {
    const inNow = st === "open" || (me ? st === "mine" : st === "theirs");
    const face: Face = st === "open" ? "laugh" : inNow ? "wink" : me ? "look" : "calm";
    return (
      <span className="n-say" data-me={me || undefined}>
        <Bean role={role} face={face} look={me ? -3 : 3} size={66} bust />
        <span className={`n-bub n-bub-${role}`} data-in={inNow || undefined}>
          {st === "open" ? words(said(me ? s.me : us.them?.user_id)) : inNow ? <><i /><i /><i /></> : me ? <><Icon name="pen" className="size-6" />{w("q.write")}</> : null}
        </span>
      </span>
    );
  };
  return (
    <button data-paper className="n-lead n-ask u-coral" onClick={() => show({ k: "question", day: today })}>
      <h2 className="u-h">{questionText(q, lang)}</h2>
      {st === "empty" || st === "theirs" || st === "open" || st === "mine" ? <>{(st === "theirs" || st === "open") && line(theirRole, false)}{line(myRole, true)}</> : null}
      <span className="n-hidden">{st === "open" ? w("q.open") : st === "mine" ? w("q.waiting") : st === "theirs" ? wt("q.theirs") : w("q.short")}</span>
    </button>
  );
}

export function QuestionTile({ us, q, r }: { us: Us; q: Question; r?: Reveal }) {
  const { s, w, wt, lang, today, theirRole, myRole } = us;
  const st = revealState(r, s.me);
  return (
    <button data-paper className="u-tile u-coral n-tile" onClick={() => show({ k: "question", day: today })} data-news={st === "theirs" || undefined}>
      <h2 className="u-h2 n-q">{questionText(q, lang)}</h2>
      <small>{st === "open" ? w("q.open") : st === "mine" ? w("q.waiting") : st === "theirs" ? wt("q.theirs") : w("q.short")}</small>
      <Bean role={st === "theirs" ? theirRole : myRole} face={st === "theirs" ? "wink" : st === "empty" ? "look" : "happy"} look={-3} size={58} bust className="n-corner" />
    </button>
  );
}

// ------------------------------------------------------------------ the game that waits
export function GameTile({ us }: { us: Us }) {
  const { s, w, wt } = us;
  const turn = myMoves(us)[0];
  const open = turn ?? s.games.find((g) => !g.over_at);
  return (
    <Link href={open ? `/play?g=${open.kind}` : "/play"} data-paper data-mine={!!turn} data-news={!!turn || undefined} className="u-tile u-blue n-tile">
      <span className="n-art"><GameArt kind={open?.kind ?? "four"} size={62} /></span>
      <h2 className="u-h2">{open ? w(`game.${open.kind}`) : w("tab.play")}</h2>
      <small>{open ? (turn ? w(turn.over_at ? "lines.read" : "play.yours") : wt("play.theirs")) : w("play.start")}</small>
    </Link>
  );
}
