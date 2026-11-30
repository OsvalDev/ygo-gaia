import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { isErr, isOk } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import { parseLfList, resolveBanlistForCards } from '../banlist/parser.js';
import { normalizeRawCard, type RawCdbRow } from '../cdb/decode.js';
import { mergeCardMetadata, type YgoProDeckCardEntry } from '../upstream/merger.js';

import { buildCardsBundle } from './manifest.js';
import { validateCards } from './validate.js';

const FIXTURES_DIR = resolve(import.meta.dirname, '../../fixtures');
const RAW_CARDS = JSON.parse(
  readFileSync(resolve(FIXTURES_DIR, 'raw-cards.json'), 'utf8'),
) as RawCdbRow[];
const YGOPRO_FIXTURE = JSON.parse(
  readFileSync(resolve(FIXTURES_DIR, 'ygoprodeck.json'), 'utf8'),
) as { data: YgoProDeckCardEntry[] };
const TCG_LFLIST = readFileSync(resolve(FIXTURES_DIR, '0TCG.lflist.conf'), 'utf8');
const OCG_LFLIST = readFileSync(resolve(FIXTURES_DIR, '1OCG.lflist.conf'), 'utf8');

function buildFixtureCards() {
  const cdbCards = RAW_CARDS.map(normalizeRawCard).filter(
    (c): c is NonNullable<typeof c> => c !== null,
  );
  const banlists = resolveBanlistForCards(
    cdbCards,
    parseLfList(TCG_LFLIST),
    parseLfList(OCG_LFLIST),
  );
  return mergeCardMetadata({
    cdbCards,
    banlists,
    ygoProDeckCards: YGOPRO_FIXTURE.data,
    availableImagePasscodes: new Set([89631139, 46986414]),
  }).cards;
}

describe('Validation gate and manifest builder', () => {
  it('validates fixture cards and measures compressed payload under budget', () => {
    const cards = buildFixtureCards();
    const result = validateCards(cards, { minCardCount: 20 });

    expect(isOk(result)).toBe(true);
    if (isOk(result)) {
      expect(result.value.cardCount).toBe(cards.length);
      expect(result.value.gzipBytes).toBeLessThan(2.5 * 1024 * 1024);
    }
  });

  it('rejects duplicate IDs, below-threshold counts, and oversized compressed payloads', () => {
    const cards = buildFixtureCards();
    const first = cards[0];
    expect(first).toBeDefined();
    if (first === undefined) {
      return;
    }

    const withDup = [...cards, first];
    const dupResult = validateCards(withDup, { minCardCount: 20 });
    expect(isErr(dupResult)).toBe(true);

    const minCountResult = validateCards(cards, { minCardCount: 10_000 });
    expect(isErr(minCountResult)).toBe(true);

    const budgetResult = validateCards(cards, { minCardCount: 20, maxCompressedBytes: 100 });
    expect(isErr(budgetResult)).toBe(true);
  });

  it('produces deterministic sha256 regardless of input card ordering', () => {
    const cards = buildFixtureCards();
    const bundleA = buildCardsBundle({
      cards,
      babelCdbSha: 'abc123',
      lfListsSha: 'def456',
      generatedAt: '2026-11-30T04:00:00.000Z',
    });
    const bundleB = buildCardsBundle({
      cards: [...cards].reverse(),
      babelCdbSha: 'abc123',
      lfListsSha: 'def456',
      generatedAt: '2026-11-30T04:00:00.000Z',
    });

    expect(bundleA.manifest.sha256).toBe(bundleB.manifest.sha256);
    expect(bundleA.manifest.version).toBe(bundleB.manifest.version);
    expect(bundleA.manifest.upstream).toEqual({
      babelCdbSha: 'abc123',
      lfListsSha: 'def456',
    });
  });
});
