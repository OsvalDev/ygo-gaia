import type { Deck } from '../deck.js';
import { createMulberry32, normalizeSeed, type Prng } from '../probability/prng.js';

import type {
  BoardCardInstance,
  DuelPhase,
  EmzIndex,
  FiveSlotTuple,
  MmzIndex,
  PileZoneId,
  SandboxState,
  StzIndex,
  TwoSlotTuple,
  ZoneRef,
} from './types.js';

export const DEFAULT_LP = 8000;

export const DUEL_PHASES: readonly DuelPhase[] = ['DP', 'SP', 'MP1', 'BP', 'MP2', 'EP'];

export interface CreateSandboxOptions {
  seed?: number | string;
  shuffle?: boolean;
}

/** Derives a deterministic PRNG for a given `(seed, rngStep)` pair. */
export function deriveStepPrng(seed: number, rngStep: number): Prng {
  const mixed = (seed ^ Math.imul((rngStep + 1) >>> 0, 0x9e3779b1)) >>> 0;
  return createMulberry32(mixed);
}

function makeCardInstance(instanceId: string, cardId: number): BoardCardInstance {
  return {
    instanceId,
    cardId,
    position: 'attack',
    orientation: 'face-up',
    counters: {},
    note: '',
    xyzMaterials: [],
    isToken: false,
  };
}

function shuffleInstances(
  items: ReadonlyArray<BoardCardInstance>,
  prng: Prng,
): BoardCardInstance[] {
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

/** Creates an initial rules-free Sandbox board state from a Deck's Main and Extra decks. */
export function createSandboxState(
  deck: Pick<Deck, 'id' | 'main' | 'extra'>,
  options: CreateSandboxOptions = {},
): SandboxState {
  const seed = normalizeSeed(options.seed);
  const mainCards = deck.main.map((cardId, idx) => makeCardInstance(`main-${String(idx)}`, cardId));
  const extraCards = deck.extra.map((cardId, idx) =>
    makeCardInstance(`extra-${String(idx)}`, cardId),
  );
  const shouldShuffle = options.shuffle ?? true;
  const mainDeck = shouldShuffle ? shuffleInstances(mainCards, deriveStepPrng(seed, 0)) : mainCards;

  return {
    deckId: deck.id,
    seed,
    rngStep: shouldShuffle ? 1 : 0,
    tokenCounter: 0,
    initialMainDeckIds: [...deck.main],
    initialExtraDeckIds: [...deck.extra],
    mmz: [null, null, null, null, null],
    stz: [null, null, null, null, null],
    emz: [null, null],
    field: null,
    gy: [],
    banished: [],
    mainDeck,
    extraDeck: extraCards,
    hand: [],
    utilities: {
      lp: DEFAULT_LP,
      turn: 1,
      phase: 'DP',
    },
  };
}

export function isMonsterZone(ref: ZoneRef): ref is
  | { zone: 'mmz'; index: MmzIndex }
  | {
      zone: 'emz';
      index: EmzIndex;
    } {
  return ref.zone === 'mmz' || ref.zone === 'emz';
}

export function isSingleSlotZone(
  ref: ZoneRef,
): ref is
  | { zone: 'field' }
  | { zone: 'mmz'; index: MmzIndex }
  | { zone: 'stz'; index: StzIndex }
  | { zone: 'emz'; index: EmzIndex } {
  return ref.zone === 'field' || ref.zone === 'mmz' || ref.zone === 'stz' || ref.zone === 'emz';
}

export function isPileZone(ref: ZoneRef): ref is { zone: PileZoneId } {
  return (
    ref.zone === 'gy' ||
    ref.zone === 'banished' ||
    ref.zone === 'mainDeck' ||
    ref.zone === 'extraDeck' ||
    ref.zone === 'hand'
  );
}

export function isFieldZoneRef(ref: ZoneRef): boolean {
  return isSingleSlotZone(ref);
}

export function isSameZoneRef(a: ZoneRef, b: ZoneRef): boolean {
  if (a.zone !== b.zone) {
    return false;
  }
  if (a.zone === 'mmz' && b.zone === 'mmz') {
    return a.index === b.index;
  }
  if (a.zone === 'stz' && b.zone === 'stz') {
    return a.index === b.index;
  }
  if (a.zone === 'emz' && b.zone === 'emz') {
    return a.index === b.index;
  }
  return true;
}

export function getSingleSlotCard(
  state: SandboxState,
  ref:
    | { zone: 'field' }
    | { zone: 'mmz'; index: MmzIndex }
    | { zone: 'stz'; index: StzIndex }
    | { zone: 'emz'; index: EmzIndex },
): BoardCardInstance | null {
  switch (ref.zone) {
    case 'field':
      return state.field;
    case 'mmz':
      return state.mmz[ref.index];
    case 'stz':
      return state.stz[ref.index];
    case 'emz':
      return state.emz[ref.index];
  }
}

export function setSingleSlotCard(
  state: SandboxState,
  ref:
    | { zone: 'field' }
    | { zone: 'mmz'; index: MmzIndex }
    | { zone: 'stz'; index: StzIndex }
    | { zone: 'emz'; index: EmzIndex },
  card: BoardCardInstance | null,
): SandboxState {
  switch (ref.zone) {
    case 'field':
      return { ...state, field: card };
    case 'mmz': {
      const next: FiveSlotTuple = [...state.mmz];
      next[ref.index] = card;
      return { ...state, mmz: next };
    }
    case 'stz': {
      const next: FiveSlotTuple = [...state.stz];
      next[ref.index] = card;
      return { ...state, stz: next };
    }
    case 'emz': {
      const next: TwoSlotTuple = [...state.emz];
      next[ref.index] = card;
      return { ...state, emz: next };
    }
  }
}

export interface CardLocation {
  ref: ZoneRef;
  card: BoardCardInstance;
  pileIndex?: number;
}

/** Finds a card instance in any top-level board zone or pile (excluding nested Xyz materials). */
export function findCardLocation(state: SandboxState, instanceId: string): CardLocation | null {
  if (state.field?.instanceId === instanceId) {
    return { ref: { zone: 'field' }, card: state.field };
  }
  for (let i = 0; i < state.mmz.length; i += 1) {
    const c = state.mmz[i];
    if (c?.instanceId === instanceId) {
      return { ref: { zone: 'mmz', index: i as MmzIndex }, card: c };
    }
  }
  for (let i = 0; i < state.stz.length; i += 1) {
    const c = state.stz[i];
    if (c?.instanceId === instanceId) {
      return { ref: { zone: 'stz', index: i as StzIndex }, card: c };
    }
  }
  for (let i = 0; i < state.emz.length; i += 1) {
    const c = state.emz[i];
    if (c?.instanceId === instanceId) {
      return { ref: { zone: 'emz', index: i as EmzIndex }, card: c };
    }
  }

  const piles: readonly PileZoneId[] = ['hand', 'gy', 'banished', 'mainDeck', 'extraDeck'];
  for (const pile of piles) {
    const list = state[pile];
    const idx = list.findIndex((c) => c.instanceId === instanceId);
    if (idx !== -1) {
      const card = list[idx];
      if (card !== undefined) {
        return { ref: { zone: pile }, card, pileIndex: idx };
      }
    }
  }

  return null;
}

/** Collects all non-token `instanceId`s across all zones, piles, and attached Xyz materials. */
export function collectAllNonTokenInstanceIds(state: SandboxState): string[] {
  const ids: string[] = [];
  const visit = (card: BoardCardInstance | null | undefined): void => {
    if (card === null || card === undefined) {
      return;
    }
    if (!card.isToken) {
      ids.push(card.instanceId);
    }
    for (const mat of card.xyzMaterials) {
      visit(mat);
    }
  };

  visit(state.field);
  for (const c of state.mmz) visit(c);
  for (const c of state.stz) visit(c);
  for (const c of state.emz) visit(c);
  for (const c of state.hand) visit(c);
  for (const c of state.gy) visit(c);
  for (const c of state.banished) visit(c);
  for (const c of state.mainDeck) visit(c);
  for (const c of state.extraDeck) visit(c);

  return ids;
}
