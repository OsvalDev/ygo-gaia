import type { Card } from '@ygo-gaia/deck-core';

import { isAlternateArtVariant } from '../card-search/filters.js';

export type AuditCategory = 'card' | 'variant' | 'token';

export type AuditFilterKind = 'all' | 'missing-image' | 'tokens' | 'variants';

export interface AuditCategoryCounts {
  readonly total: number;
  readonly withImage: number;
  readonly missingImage: number;
}

export interface CatalogAuditSummary {
  readonly overall: AuditCategoryCounts;
  readonly cards: AuditCategoryCounts;
  readonly variants: AuditCategoryCounts;
  readonly tokens: AuditCategoryCounts;
  readonly missingCropped: number;
}

export interface AuditEntry {
  readonly card: Card;
  readonly category: AuditCategory;
  readonly hasSmall: boolean;
  readonly hasLarge: boolean;
  readonly hasCropped: boolean;
  readonly hasAnyImage: boolean;
}

/** Classifies a catalog entry into `token`, `variant`, or normal `card`. */
export function classifyAuditCard(card: Card, cardsById: ReadonlyMap<number, Card>): AuditCategory {
  if (card.isToken) {
    return 'token';
  }
  if (isAlternateArtVariant(card, cardsById)) {
    return 'variant';
  }
  return 'card';
}

/** Projects every catalog entry into an audit record preserving 100% of cards, variants, and tokens. */
export function buildAuditEntries(cards: ReadonlyArray<Card>): AuditEntry[] {
  const cardsById = new Map<number, Card>();
  for (const card of cards) {
    cardsById.set(card.id, card);
  }

  return cards.map((card) => {
    const hasSmall = card.image.small !== null;
    const hasLarge = card.image.large !== null;
    const hasCropped = card.image.cropped !== null;
    return {
      card,
      category: classifyAuditCard(card, cardsById),
      hasSmall,
      hasLarge,
      hasCropped,
      hasAnyImage: hasSmall && hasLarge,
    };
  });
}

function emptyCounts(): { total: number; withImage: number; missingImage: number } {
  return { total: 0, withImage: 0, missingImage: 0 };
}

/** Computes image-coverage counts across overall catalog, normal cards, variants, and tokens. */
export function computeCatalogAuditSummary(
  entries: ReadonlyArray<AuditEntry>,
): CatalogAuditSummary {
  const overall = emptyCounts();
  const cards = emptyCounts();
  const variants = emptyCounts();
  const tokens = emptyCounts();
  let missingCropped = 0;

  for (const entry of entries) {
    const bucket =
      entry.category === 'token' ? tokens : entry.category === 'variant' ? variants : cards;
    overall.total += 1;
    bucket.total += 1;
    if (entry.hasSmall) {
      overall.withImage += 1;
      bucket.withImage += 1;
    } else {
      overall.missingImage += 1;
      bucket.missingImage += 1;
    }
    if (!entry.hasCropped) {
      missingCropped += 1;
    }
  }

  return {
    overall,
    cards,
    variants,
    tokens,
    missingCropped,
  };
}

/** Filters audit entries by category/status tab and free-text query (name, passcode, or alias). */
export function filterAuditEntries(
  entries: ReadonlyArray<AuditEntry>,
  filter: AuditFilterKind,
  query: string,
): AuditEntry[] {
  const normalizedQuery = query.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filter === 'missing-image' && entry.hasSmall) {
      return false;
    }
    if (filter === 'tokens' && entry.category !== 'token') {
      return false;
    }
    if (filter === 'variants' && entry.category !== 'variant') {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }
    const idText = String(entry.card.id);
    const aliasText = entry.card.alias !== null ? String(entry.card.alias) : '';
    return (
      entry.card.name.toLowerCase().includes(normalizedQuery) ||
      idText.includes(normalizedQuery) ||
      aliasText.includes(normalizedQuery)
    );
  });
}
