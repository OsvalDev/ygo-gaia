import type { Card, CardsPayload } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import fixtureCardsJson from '../../../../../packages/card-data/fixtures/cards.fixture.json';

import {
  DEFAULT_FILTER_STATE,
  filterCards,
  filterSearchVisibleCards,
  hasActiveFilters,
  isAlternateArtVariant,
  parseFilterParams,
  serializeFilterParams,
  sortCards,
  type CardFilterState,
} from './filters.js';

const FIXTURE_CARDS: Card[] = (fixtureCardsJson as CardsPayload).cards;

describe('Card filter engine, sorting, and URL codec', () => {
  it('combines filters with AND across dimensions and OR within a single filter', () => {
    const state: CardFilterState = {
      ...DEFAULT_FILTER_STATE,
      frames: ['normal', 'effect'],
      attributes: ['LIGHT', 'DARK'],
      levels: [7, 8],
    };

    const results = filterCards(FIXTURE_CARDS, state, null);
    expect(results.length).toBeGreaterThan(0);
    for (const card of results) {
      expect(['normal', 'effect']).toContain(card.frameType);
      expect(['LIGHT', 'DARK']).toContain(card.attribute);
      expect([7, 8]).toContain(card.level);
    }
  });

  it('excludes unknown (?) and null stats from ATK/DEF range unless includeUnknown is enabled', () => {
    const strictAtk = filterCards(
      FIXTURE_CARDS,
      { ...DEFAULT_FILTER_STATE, atkMin: 0, atkMax: 5000, includeUnknownAtk: false },
      null,
    );
    expect(strictAtk.some((c) => c.atk === 'unknown')).toBe(false);
    expect(strictAtk.some((c) => c.atk === null)).toBe(false);

    const withUnknownAtk = filterCards(
      FIXTURE_CARDS,
      { ...DEFAULT_FILTER_STATE, atkMin: 0, atkMax: 5000, includeUnknownAtk: true },
      null,
    );
    expect(withUnknownAtk.some((c) => c.atk === 'unknown')).toBe(true);
    expect(withUnknownAtk.some((c) => c.atk === null)).toBe(false);

    // Link monsters have def: null and must be excluded by DEF range filters
    const strictDef = filterCards(
      FIXTURE_CARDS,
      { ...DEFAULT_FILTER_STATE, defMin: 0, defMax: 5000, includeUnknownDef: true },
      null,
    );
    expect(strictDef.some((c) => c.frameType === 'link')).toBe(false);
  });

  it('sorts by ATK descending and relevance rank', () => {
    const sortedAtk = sortCards(FIXTURE_CARDS, 'atk', 'desc');
    expect(sortedAtk[0]?.atk).toBe(4500);

    const [first, second, third] = FIXTURE_CARDS;
    expect(first && second && third).toBeDefined();
    if (!first || !second || !third) {
      return;
    }
    const rank = new Map<number, number>([
      [third.id, 0],
      [first.id, 1],
      [second.id, 2],
    ]);
    const sortedRel = sortCards([first, second, third], 'relevance', 'asc', rank);
    expect(sortedRel.map((c) => c.id)).toEqual([third.id, first.id, second.id]);
  });

  it('round-trips active filter state through URLSearchParams cleanly', () => {
    const custom: CardFilterState = {
      ...DEFAULT_FILTER_STATE,
      query: 'dragon',
      frames: ['normal', 'fusion'],
      attributes: ['LIGHT'],
      atkMin: 2500,
      includeUnknownAtk: true,
      format: 'ocg',
      banlistStatuses: ['limited'],
      sortBy: 'atk',
      sortDir: 'desc',
      viewMode: 'list',
      selectedCardId: 89631139,
    };

    expect(hasActiveFilters(custom)).toBe(true);
    expect(hasActiveFilters(DEFAULT_FILTER_STATE)).toBe(false);

    const serialized = serializeFilterParams(custom);
    const parsed = parseFilterParams(new URLSearchParams(serialized.toString()));
    expect(parsed).toEqual(custom);
    expect(serializeFilterParams(DEFAULT_FILTER_STATE).toString()).toBe('');
  });

  it('hides Tokens and redundant imageless alt-art variants while preserving different-name alias cards and fallback-less variants', () => {
    const baseDarkMagician = FIXTURE_CARDS.find((c) => c.id === 46986414);
    const altDarkMagician = FIXTURE_CARDS.find((c) => c.id === 46986415);
    const harpieLady = FIXTURE_CARDS.find((c) => c.id === 76812113);
    const harpieLady1 = FIXTURE_CARDS.find((c) => c.id === 91932350);
    const sheepToken = FIXTURE_CARDS.find((c) => c.id === 73915052);

    expect(
      baseDarkMagician && altDarkMagician && harpieLady && harpieLady1 && sheepToken,
    ).toBeDefined();
    if (!baseDarkMagician || !altDarkMagician || !harpieLady || !harpieLady1 || !sheepToken) {
      return;
    }

    const withBaseImg: Card[] = [
      {
        ...baseDarkMagician,
        image: {
          small: 'images/small/46986414.webp',
          large: 'images/large/46986414.webp',
          cropped: null,
        },
      },
      {
        ...altDarkMagician,
        image: { small: null, large: null, cropped: null },
      },
      {
        ...harpieLady,
        image: {
          small: 'images/small/76812113.webp',
          large: 'images/large/76812113.webp',
          cropped: null,
        },
      },
      {
        ...harpieLady1,
        image: { small: null, large: null, cropped: null },
      },
      {
        ...sheepToken,
        image: {
          small: 'images/small/73915052.webp',
          large: 'images/large/73915052.webp',
          cropped: null,
        },
      },
    ];

    const byId = new Map(withBaseImg.map((c) => [c.id, c]));
    expect(isAlternateArtVariant(altDarkMagician, byId)).toBe(true);
    expect(isAlternateArtVariant(harpieLady1, byId)).toBe(false);

    const visibleIds = filterSearchVisibleCards(withBaseImg).map((c) => c.id);
    expect(visibleIds).toEqual([46986414, 76812113, 91932350]);

    // When the base card also lacks an image, the variant stays visible with placeholder
    const withoutBaseImg = withBaseImg.map((c) =>
      c.id === 46986414 ? { ...c, image: { small: null, large: null, cropped: null } } : c,
    );
    expect(filterSearchVisibleCards(withoutBaseImg).map((c) => c.id)).toEqual([
      46986414, 46986415, 76812113, 91932350,
    ]);

    // When the alt-art variant has its own image, it stays visible alongside the base card
    const withAltImg = withBaseImg.map((c) =>
      c.id === 46986415
        ? {
            ...c,
            image: {
              small: 'images/small/46986415.webp',
              large: 'images/large/46986415.webp',
              cropped: null,
            },
          }
        : c,
    );
    expect(filterSearchVisibleCards(withAltImg).map((c) => c.id)).toEqual([
      46986414, 46986415, 76812113, 91932350,
    ]);
  });
});
