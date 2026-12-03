import type { Card, CardsPayload } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import fixtureCardsJson from '../../../../../packages/card-data/fixtures/cards.fixture.json';

import { buildAuditEntries, computeCatalogAuditSummary, filterAuditEntries } from './metrics.js';

const FIXTURE_CARDS: Card[] = (fixtureCardsJson as CardsPayload).cards;

describe('Catalog audit metrics and filtering', () => {
  it('classifies normal cards, same-name alt-art variants, and tokens accurately', () => {
    const sample: Card[] = FIXTURE_CARDS.map((card) => {
      if (card.id === 89631139) {
        return {
          ...card,
          image: {
            small: 'images/small/89631139.webp',
            large: 'images/large/89631139.webp',
            cropped: 'images/cropped/89631139.webp',
          },
        };
      }
      if (card.id === 73915052) {
        return {
          ...card,
          image: {
            small: 'images/small/73915052.webp',
            large: 'images/large/73915052.webp',
            cropped: null,
          },
        };
      }
      return card;
    });

    const entries = buildAuditEntries(sample);
    const summary = computeCatalogAuditSummary(entries);

    expect(summary.overall.total).toBe(50);
    expect(summary.tokens).toEqual({ total: 1, withImage: 1, missingImage: 0 });
    expect(summary.variants).toEqual({ total: 1, withImage: 0, missingImage: 1 });
    // Harpie Lady 1 (#91932350) has a different name from Harpie Lady (#76812113) -> normal card
    expect(summary.cards).toEqual({ total: 48, withImage: 1, missingImage: 47 });
    expect(summary.overall).toEqual({ total: 50, withImage: 2, missingImage: 48 });
    expect(summary.missingCropped).toBe(49);

    const harpie1 = entries.find((e) => e.card.id === 91932350);
    expect(harpie1?.category).toBe('card');

    const altDm = entries.find((e) => e.card.id === 46986415);
    expect(altDm?.category).toBe('variant');
  });

  it('filters entries by category, missing status, and name/passcode/alias query', () => {
    const sample: Card[] = FIXTURE_CARDS.map((card) =>
      card.id === 89631139
        ? {
            ...card,
            image: {
              small: 'images/small/89631139.webp',
              large: 'images/large/89631139.webp',
              cropped: null,
            },
          }
        : card,
    );
    const entries = buildAuditEntries(sample);

    expect(filterAuditEntries(entries, 'missing-image', '').length).toBe(49);
    expect(filterAuditEntries(entries, 'tokens', '').map((e) => e.card.id)).toEqual([73915052]);
    expect(filterAuditEntries(entries, 'variants', '').map((e) => e.card.id)).toEqual([46986415]);
    expect(filterAuditEntries(entries, 'all', '73915052').map((e) => e.card.name)).toEqual([
      'Sheep Token',
    ]);
    // Matches by alias passcode
    expect(filterAuditEntries(entries, 'variants', '46986414').map((e) => e.card.id)).toEqual([
      46986415,
    ]);
  });
});
