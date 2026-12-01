import { normalizeSeed, type Prng } from './prng.js';

export type TurnOrder = 'first' | 'second';

export interface HandState {
  seed: number;
  turnOrder: TurnOrder;
  hand: number[];
  remaining: number[];
}

export function getDrawCount(turnOrder: TurnOrder): 5 | 6 {
  return turnOrder === 'second' ? 6 : 5;
}

function shuffleCopy(items: ReadonlyArray<number>, prng: Prng): number[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(prng.next() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return copy;
}

/** Draws an opening hand (5 going first, 6 going second) without replacement. */
export function drawHand(
  mainDeck: ReadonlyArray<number>,
  turnOrder: TurnOrder,
  prng: Prng,
  seed?: number,
): HandState {
  const resolvedSeed = seed !== undefined ? normalizeSeed(seed) : normalizeSeed();
  const shuffled = shuffleCopy(mainDeck, prng);
  const count = Math.min(getDrawCount(turnOrder), shuffled.length);
  return {
    seed: resolvedSeed,
    turnOrder,
    hand: shuffled.slice(0, count),
    remaining: shuffled.slice(count),
  };
}

/** Returns all cards to the Main Deck and draws a fresh opening hand. */
export function redrawHand(
  _state: HandState,
  mainDeck: ReadonlyArray<number>,
  prng: Prng,
  seed?: number,
): HandState {
  return drawHand(mainDeck, _state.turnOrder, prng, seed);
}

/** Draws the next card from the remaining deck into the hand (no-op if empty). */
export function drawNextCard(state: HandState): HandState {
  const [nextCard, ...rest] = state.remaining;
  if (nextCard === undefined) {
    return state;
  }
  return {
    ...state,
    hand: [...state.hand, nextCard],
    remaining: rest,
  };
}
