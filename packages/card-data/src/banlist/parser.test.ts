import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { parseLfList, resolveBanlistForCards } from './parser.js';

const TCG_FIXTURE = readFileSync(
  resolve(import.meta.dirname, '../../fixtures/0TCG.lflist.conf'),
  'utf8',
);
const OCG_FIXTURE = readFileSync(
  resolve(import.meta.dirname, '../../fixtures/1OCG.lflist.conf'),
  'utf8',
);

describe('LFList parser and printed-name rule', () => {
  it('parses forbidden, limited, and semi-limited entries from the first active section', () => {
    const tcg = parseLfList(TCG_FIXTURE);
    const ocg = parseLfList(OCG_FIXTURE);

    expect(tcg.get(55144522)).toBe('forbidden');
    expect(tcg.get(76812113)).toBe('limited');
    expect(tcg.get(46986414)).toBe('semi-limited');
    expect(ocg.get(23434538)).toBe('semi-limited');
    expect(ocg.get(46986414)).toBe('limited');
  });

  it('stops at the second ! header so historical lists do not overwrite the latest list', () => {
    const multiSection = [
      '!2026.11 Latest',
      '55144522 1 -- Pot of Greed',
      '!2025.01 Older',
      '55144522 0 -- Pot of Greed',
      '89631139 1 -- Blue-Eyes White Dragon',
    ].join('\n');

    const parsed = parseLfList(multiSection);
    expect(parsed.get(55144522)).toBe('limited');
    expect(parsed.has(89631139)).toBe(false);
  });

  it('inherits banlist status for alternate artworks with identical printed name, not different-named aliases', () => {
    const tcg = parseLfList(TCG_FIXTURE);
    const ocg = parseLfList(OCG_FIXTURE);

    const cards = [
      { id: 46986414, alias: null, name: 'Dark Magician' },
      { id: 46986415, alias: 46986414, name: 'Dark Magician' },
      { id: 76812113, alias: null, name: 'Harpie Lady' },
      { id: 91932350, alias: 76812113, name: 'Harpie Lady 1' },
      { id: 89631139, alias: null, name: 'Blue-Eyes White Dragon' },
    ];

    const resolved = resolveBanlistForCards(cards, tcg, ocg);

    expect(resolved.get(46986414)).toEqual({ tcg: 'semi-limited', ocg: 'limited' });
    expect(resolved.get(46986415)).toEqual({ tcg: 'semi-limited', ocg: 'limited' });
    expect(resolved.get(76812113)).toEqual({ tcg: 'limited', ocg: 'semi-limited' });
    expect(resolved.get(91932350)).toEqual({ tcg: 'unlimited', ocg: 'unlimited' });
    expect(resolved.get(89631139)).toEqual({ tcg: 'unlimited', ocg: 'unlimited' });
  });
});
