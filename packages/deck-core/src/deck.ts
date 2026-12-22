import { isExtraDeckFrame, type Card, type FrameType } from './card.js';
import type { ProbabilityGroup } from './probability/groups.js';
import { err, ok, type Result } from './result.js';

export type DeckZone = 'main' | 'extra' | 'side';
export type DeckFormat = 'tcg' | 'ocg';
export type DeckSortBy = 'type' | 'name' | 'level';

export interface DeckLists {
  main: number[];
  extra: number[];
  side: number[];
}

export interface Deck extends DeckLists {
  id: string;
  name: string;
  format: DeckFormat;
  createdAt: string;
  updatedAt: string;
  probabilityGroups?: ProbabilityGroup[];
}

export interface DeckTypeBreakdown {
  monster: number;
  spell: number;
  trap: number;
  unknown: number;
}

export interface DeckCounts {
  main: number;
  extra: number;
  side: number;
  breakdown: DeckTypeBreakdown;
}

export interface DeckBackupPayload {
  version: 1;
  exportedAt: string;
  decks: Deck[];
}

export type DeckMutationErrorCode = 'token-not-allowed' | 'zone-full' | 'invalid-index';

export interface CreateEmptyDeckOptions {
  id: string;
  name: string;
  format?: DeckFormat;
  now?: string;
}

export function createEmptyDeck(options: CreateEmptyDeckOptions): Deck {
  const now = options.now ?? new Date().toISOString();
  return {
    id: options.id,
    name: options.name,
    format: options.format ?? 'tcg',
    createdAt: now,
    updatedAt: now,
    main: [],
    extra: [],
    side: [],
  };
}

export function resolveDefaultZone(card: Pick<Card, 'frameType'>): 'main' | 'extra' {
  return isExtraDeckFrame(card.frameType) ? 'extra' : 'main';
}

export function addCardToDeck(
  deck: Deck,
  card: Pick<Card, 'id' | 'frameType' | 'isToken'>,
  targetZone?: DeckZone,
  now: string = new Date().toISOString(),
): Result<Deck, DeckMutationErrorCode> {
  if (card.isToken) {
    return err('token-not-allowed');
  }
  const zone = targetZone ?? resolveDefaultZone(card);
  const maxCards = zone === 'main' ? 60 : 15;
  if (deck[zone].length >= maxCards) {
    return err('zone-full');
  }
  return ok({
    ...deck,
    updatedAt: now,
    [zone]: [...deck[zone], card.id],
  });
}

export function removeCardFromDeck(
  deck: Deck,
  zone: DeckZone,
  index: number,
  now: string = new Date().toISOString(),
): Result<Deck, DeckMutationErrorCode> {
  const current = deck[zone];
  if (!Number.isInteger(index) || index < 0 || index >= current.length) {
    return err('invalid-index');
  }
  return ok({
    ...deck,
    updatedAt: now,
    [zone]: [...current.slice(0, index), ...current.slice(index + 1)],
  });
}

export function moveCardBetweenZones(
  deck: Deck,
  fromZone: DeckZone,
  fromIndex: number,
  toZone: DeckZone,
  toIndex?: number,
  now: string = new Date().toISOString(),
): Result<Deck, DeckMutationErrorCode> {
  const source = deck[fromZone];
  if (!Number.isInteger(fromIndex) || fromIndex < 0 || fromIndex >= source.length) {
    return err('invalid-index');
  }
  const cardId = source[fromIndex];
  if (cardId === undefined) {
    return err('invalid-index');
  }

  if (fromZone === toZone) {
    const targetIdx = toIndex ?? source.length - 1;
    return reorderZone(deck, fromZone, fromIndex, targetIdx, now);
  }

  const dest = deck[toZone];
  const maxCards = toZone === 'main' ? 60 : 15;
  if (dest.length >= maxCards) {
    return err('zone-full');
  }
  const nextSource = [...source.slice(0, fromIndex), ...source.slice(fromIndex + 1)];
  const insertAt =
    toIndex === undefined ? dest.length : Math.max(0, Math.min(toIndex, dest.length));
  const nextDest = [...dest.slice(0, insertAt), cardId, ...dest.slice(insertAt)];

  return ok({
    ...deck,
    updatedAt: now,
    [fromZone]: nextSource,
    [toZone]: nextDest,
  });
}

export function reorderZone(
  deck: Deck,
  zone: DeckZone,
  fromIndex: number,
  toIndex: number,
  now: string = new Date().toISOString(),
): Result<Deck, DeckMutationErrorCode> {
  const list = deck[zone];
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    fromIndex >= list.length ||
    toIndex < 0 ||
    toIndex >= list.length
  ) {
    return err('invalid-index');
  }
  if (fromIndex === toIndex) {
    return ok(deck);
  }
  const item = list[fromIndex];
  if (item === undefined) {
    return err('invalid-index');
  }
  const next = [...list];
  next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return ok({
    ...deck,
    updatedAt: now,
    [zone]: next,
  });
}

const FRAME_SORT_RANK: Record<FrameType, number> = {
  normal: 0,
  effect: 1,
  ritual: 2,
  'pendulum-normal': 3,
  'pendulum-effect': 4,
  'pendulum-ritual': 5,
  fusion: 6,
  'pendulum-fusion': 7,
  synchro: 8,
  'pendulum-synchro': 9,
  xyz: 10,
  'pendulum-xyz': 11,
  link: 12,
  spell: 13,
  trap: 14,
  token: 15,
};

function getSortLevel(card: Card | undefined): number {
  if (card === undefined) {
    return -1;
  }
  return card.level ?? card.rank ?? card.linkRating ?? -1;
}

export function sortZone(
  deck: Deck,
  zone: DeckZone,
  cardIndex: ReadonlyMap<number, Card>,
  sortBy: DeckSortBy,
  now: string = new Date().toISOString(),
): Deck {
  const sorted = [...deck[zone]].sort((aId, bId) => {
    const a = cardIndex.get(aId);
    const b = cardIndex.get(bId);

    if (sortBy === 'type') {
      const aRank = a === undefined ? 99 : FRAME_SORT_RANK[a.frameType];
      const bRank = b === undefined ? 99 : FRAME_SORT_RANK[b.frameType];
      if (aRank !== bRank) {
        return aRank - bRank;
      }
      const levelDiff = getSortLevel(b) - getSortLevel(a);
      if (levelDiff !== 0) {
        return levelDiff;
      }
    } else if (sortBy === 'level') {
      const levelDiff = getSortLevel(b) - getSortLevel(a);
      if (levelDiff !== 0) {
        return levelDiff;
      }
    }

    const aName = a?.name ?? '';
    const bName = b?.name ?? '';
    const nameDiff = aName.localeCompare(bName);
    if (nameDiff !== 0) {
      return nameDiff;
    }
    return aId - bId;
  });

  return {
    ...deck,
    updatedAt: now,
    [zone]: sorted,
  };
}

export function computeDeckCounts(
  deck: DeckLists,
  cardIndex: ReadonlyMap<number, Card>,
): DeckCounts {
  const breakdown: DeckTypeBreakdown = {
    monster: 0,
    spell: 0,
    trap: 0,
    unknown: 0,
  };

  for (const id of [...deck.main, ...deck.extra, ...deck.side]) {
    const card = cardIndex.get(id);
    if (card === undefined) {
      breakdown.unknown += 1;
    } else if (card.frameType === 'spell') {
      breakdown.spell += 1;
    } else if (card.frameType === 'trap') {
      breakdown.trap += 1;
    } else {
      breakdown.monster += 1;
    }
  }

  return {
    main: deck.main.length,
    extra: deck.extra.length,
    side: deck.side.length,
    breakdown,
  };
}
