import type { CardsPayload } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import fixtureCardsJson from '../../../../../packages/card-data/fixtures/cards.fixture.json';

import { createSearchIndex, querySearchIndex, type SearchIndexDoc } from './searchEngine.js';

const FIXTURE_CARDS = (fixtureCardsJson as CardsPayload).cards;

describe('MiniSearch engine', () => {
  it('matches exact names, prefixes, effect text, and 1-character typos (fuzzy)', () => {
    const index = createSearchIndex(FIXTURE_CARDS);

    expect(querySearchIndex(index, 'Blue-Eyes White Dragon')).toContain(89631139);
    expect(querySearchIndex(index, 'Stardust')).toContain(44508094);
    expect(querySearchIndex(index, 'Draw 2 cards')).toContain(55144522);
    // 1-char typo ("Blue-Eyez") still matches Blue-Eyes White Dragon
    expect(querySearchIndex(index, 'Blue-Eyez')).toContain(89631139);
  });

  it('keeps p95 query latency under 50 ms across 14,000 cards', () => {
    const syntheticCards: SearchIndexDoc[] = [];
    for (let i = 1; i <= 14_000; i += 1) {
      syntheticCards.push({
        id: i,
        name: `Synthetic Dragon Knight ${String(i)}`,
        desc:
          i % 10 === 0
            ? 'Special Summon 1 Dragon monster from your GY and draw 1 card.'
            : 'If this card is Normal Summoned: Target 1 card on the field; destroy it.',
      });
    }

    const index = createSearchIndex(syntheticCards);
    const queries = [
      'Dragon',
      'Knight',
      'Special Summon',
      '14000',
      'Dragob',
      'destroy',
      'Normal Summoned',
      'Synthetic',
      'GY',
      'Target',
      'Dragon 123',
      'Knight 999',
      'draw',
      'field',
      'Summon',
      'Dragon Knight',
      'Synth',
      'Knigh',
      'Special',
      'destroy it',
    ];

    const durations: number[] = [];
    for (const q of queries) {
      const start = performance.now();
      const hits = querySearchIndex(index, q);
      const elapsed = performance.now() - start;
      expect(hits.length).toBeGreaterThan(0);
      durations.push(elapsed);
    }

    durations.sort((a, b) => a - b);
    const p95Index = Math.min(durations.length - 1, Math.floor(durations.length * 0.95));
    const p95 = durations[p95Index] ?? 0;
    expect(p95).toBeLessThan(50);
  });
});
