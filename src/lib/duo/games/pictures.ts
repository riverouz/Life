import { shuffled, type Setup } from "./types";
import { PAIRS } from "./pairs";

/** How many different pictures there are for the cards (us/games/cards.tsx). The first ten are the ones there always were. */
export const PICTURES = 30;
/** Games dealt before there were more pictures keep the ones they were dealt with. */
const SINCE = "2026-12-25T04:00";
/** The picture on each of the ten pairs, the same on both phones. */
export const picturesOf = (setup: Setup, dealt: string): number[] =>
  dealt < SINCE ? [...Array(PAIRS)].map((_, i) => i) : shuffled([...Array(PICTURES)].map((_, i) => i), setup.seed + 101).slice(0, PAIRS);
