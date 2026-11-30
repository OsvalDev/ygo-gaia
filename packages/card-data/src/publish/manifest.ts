import { createHash } from 'node:crypto';

import type { Card, CardManifest, CardsPayload } from '@ygo-gaia/deck-core';

export interface BuildManifestOptions {
  cards: ReadonlyArray<Card>;
  babelCdbSha: string;
  lfListsSha: string;
  generatedAt?: string;
}

export interface BuiltCardsBundle {
  manifest: CardManifest;
  payload: CardsPayload;
  serializedPayload: string;
}

export function buildCardsBundle(options: BuildManifestOptions): BuiltCardsBundle {
  const sortedCards = [...options.cards].sort((a, b) => a.id - b.id);
  const canonicalCardsJson = JSON.stringify(sortedCards);
  const sha256 = createHash('sha256').update(canonicalCardsJson, 'utf8').digest('hex');

  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const datePrefix = generatedAt.slice(0, 10);
  const version = `${datePrefix}-${sha256.slice(0, 8)}`;

  const payload: CardsPayload = {
    version,
    generatedAt,
    cards: sortedCards,
  };

  const manifest: CardManifest = {
    version,
    generatedAt,
    cardCount: sortedCards.length,
    sha256,
    cardsUrl: `data/cards.${version}.json`,
    imagesBaseUrl: 'images',
    upstream: {
      babelCdbSha: options.babelCdbSha,
      lfListsSha: options.lfListsSha,
    },
  };

  return {
    manifest,
    payload,
    serializedPayload: JSON.stringify(payload),
  };
}
