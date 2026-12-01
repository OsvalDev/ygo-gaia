import type { Card } from '../card.js';
import type { DeckLists } from '../deck.js';
import { err, type Result } from '../result.js';

import type { CodecError, ImportReport } from './common.js';
import { parseYdke, serializeYdke } from './ydke.js';

const SHARE_FRAGMENT_PREFIX = '#deck=';

export function encodeShareFragment(deck: DeckLists): string {
  const encoded = encodeURIComponent(serializeYdke(deck)).replace(/!/gu, '%21');
  return `${SHARE_FRAGMENT_PREFIX}${encoded}`;
}

export function decodeShareFragment(hash: string): Result<DeckLists, CodecError> {
  const normalized = hash.startsWith('#') ? hash : `#${hash}`;
  if (!normalized.startsWith(SHARE_FRAGMENT_PREFIX)) {
    return err({ code: 'invalid-share-url', messageKey: 'codec.invalidShareUrl' });
  }

  const encoded = normalized.slice(SHARE_FRAGMENT_PREFIX.length);
  try {
    const decoded = decodeURIComponent(encoded);
    return parseYdke(decoded);
  } catch {
    return err({ code: 'invalid-share-url', messageKey: 'codec.invalidShareUrl' });
  }
}

export function analyzeImportedPasscodes(
  lists: DeckLists,
  cardIndex: ReadonlyMap<number, Card>,
): ImportReport {
  const unknownSet = new Set<number>();
  const unknownPasscodes: number[] = [];

  for (const id of [...lists.main, ...lists.extra, ...lists.side]) {
    if (!cardIndex.has(id) && !unknownSet.has(id)) {
      unknownSet.add(id);
      unknownPasscodes.push(id);
    }
  }

  return {
    lists,
    unknownPasscodes,
  };
}
