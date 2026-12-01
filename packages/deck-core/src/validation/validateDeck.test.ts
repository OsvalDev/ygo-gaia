import { describe, expect, it } from 'vitest';

import type { Card } from '../card.js';
import type { DeckLists } from '../deck.js';

import { getFormatRules, OCG_FORMAT_RULES, TCG_FORMAT_RULES } from './formats.js';
import { validateDeck } from './validateDeck.js';

function makeCard(id: number, overrides: Partial<Card> = {}): Card {
  return {
    id,
    alias: null,
    name: `Card ${String(id)}`,
    desc: '',
    typeFlags: ['Monster'],
    frameType: 'effect',
    isToken: false,
    formatLegality: 'tcg-ocg',
    attribute: 'LIGHT',
    race: 'Fairy',
    level: 4,
    rank: null,
    linkRating: null,
    linkMarkers: [],
    pendulumScale: null,
    atk: 1600,
    def: 1000,
    archetypes: [],
    banlist: { tcg: 'unlimited', ocg: 'unlimited' },
    image: { small: null, large: null, cropped: null },
    ...overrides,
  };
}

function buildValidMain(count: number, index: Map<number, Card>): number[] {
  const ids: number[] = [];
  for (let i = 1; i <= count; i += 1) {
    const id = 10_000 + i;
    index.set(id, makeCard(id));
    ids.push(id);
  }
  return ids;
}

describe('validateDeck', () => {
  it('AC-5.1: returns valid: true with zero issues for a legal 40/15/15 deck', () => {
    const index = new Map<number, Card>();
    const main = buildValidMain(40, index);
    const extra: number[] = [];
    for (let i = 1; i <= 15; i += 1) {
      const id = 20_000 + i;
      index.set(id, makeCard(id, { frameType: 'synchro' }));
      extra.push(id);
    }
    const side = main.slice(0, 15).map((_, idx) => {
      const id = 30_000 + idx;
      index.set(id, makeCard(id));
      return id;
    });

    const result = validateDeck({ main, extra, side }, index, TCG_FORMAT_RULES);
    expect(result).toEqual({ valid: true, issues: [] });
  });

  it('AC-1.1 & AC-1.2: reports main-size, extra-size, and side-size errors', () => {
    const index = new Map<number, Card>();
    const main39 = buildValidMain(39, index);
    const extra16 = Array.from({ length: 16 }, (_, idx) => {
      const id = 20_000 + idx;
      index.set(id, makeCard(id, { frameType: 'link' }));
      return id;
    });
    const side16 = Array.from({ length: 16 }, (_, idx) => {
      const id = 30_000 + idx;
      index.set(id, makeCard(id));
      return id;
    });

    const smallRes = validateDeck(
      { main: main39, extra: extra16, side: side16 },
      index,
      TCG_FORMAT_RULES,
    );
    expect(smallRes.valid).toBe(false);
    expect(smallRes.issues.map((i) => i.code)).toEqual(['main-size', 'extra-size', 'side-size']);

    const main61 = buildValidMain(61, index);
    const bigRes = validateDeck({ main: main61, extra: [], side: [] }, index, TCG_FORMAT_RULES);
    expect(bigRes.issues.some((i) => i.code === 'main-size' && i.params['count'] === 61)).toBe(
      true,
    );
  });

  it('AC-2.1, AC-2.2, AC-2.3: enforces printed-name 3-copy limit with alternate arts vs always-treated-as', () => {
    const index = new Map<number, Card>();
    const main = buildValidMain(34, index);

    // Alternate art sharing exact printed name (counts together across main + side)
    const dm1 = makeCard(46986414, { name: 'Dark Magician' });
    const dm2 = makeCard(46986415, { name: 'Dark Magician', alias: 46986414 });
    index.set(dm1.id, dm1);
    index.set(dm2.id, dm2);

    // "Always treated as" card with different printed name (even though alias points to Harpie Lady)
    const harpieBase = makeCard(76812113, {
      name: 'Harpie Lady',
      banlist: { tcg: 'limited', ocg: 'unlimited' },
    });
    const harpieOne = makeCard(91932350, { name: 'Harpie Lady 1', alias: 76812113 });
    index.set(harpieBase.id, harpieBase);
    index.set(harpieOne.id, harpieOne);

    const deck: DeckLists = {
      main: [...main, dm1.id, dm1.id, dm2.id, harpieBase.id, harpieOne.id, harpieOne.id],
      extra: [],
      side: [dm2.id, harpieOne.id],
    };

    const res = validateDeck(deck, index, TCG_FORMAT_RULES);
    const copyIssues = res.issues.filter((i) => i.code === 'copy-limit');
    expect(copyIssues).toHaveLength(1);
    expect(copyIssues[0]?.cardIds).toEqual([dm1.id, dm2.id]);
    expect(copyIssues[0]?.params['count']).toBe(4);
    expect(
      res.issues.some(
        (i) => i.code === 'limit-exceeded' && i.params['cardName'] === 'Harpie Lady 1',
      ),
    ).toBe(false);
  });

  it('AC-3.1 & AC-3.2: reports forbidden, limit-exceeded (1/2), and format-illegal cards', () => {
    const index = new Map<number, Card>();
    const main = buildValidMain(35, index);

    const pot = makeCard(55144522, {
      name: 'Pot of Greed',
      banlist: { tcg: 'forbidden', ocg: 'forbidden' },
    });
    const limited = makeCard(1111, {
      name: 'Limited Card',
      banlist: { tcg: 'limited', ocg: 'unlimited' },
    });
    const semi = makeCard(2222, {
      name: 'Semi Card',
      banlist: { tcg: 'semi-limited', ocg: 'unlimited' },
    });
    const ocgOnly = makeCard(3333, { name: 'OCG Exclusive', formatLegality: 'ocg' });
    index.set(pot.id, pot);
    index.set(limited.id, limited);
    index.set(semi.id, semi);
    index.set(ocgOnly.id, ocgOnly);

    const deck: DeckLists = {
      main: [...main, pot.id, limited.id, limited.id, semi.id, semi.id, semi.id, ocgOnly.id],
      extra: [],
      side: [],
    };

    const tcgRes = validateDeck(deck, index, TCG_FORMAT_RULES);
    expect(tcgRes.valid).toBe(false);
    expect(tcgRes.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(['forbidden', 'limit-exceeded', 'format-illegal']),
    );
    expect(tcgRes.issues.filter((i) => i.code === 'limit-exceeded')).toHaveLength(2);

    const ocgRes = validateDeck(deck, index, OCG_FORMAT_RULES);
    expect(ocgRes.issues.some((i) => i.code === 'format-illegal')).toBe(false);
  });

  it('AC-3.3: emits banlist-upcoming-change warning without invalidating a legal deck', () => {
    const index = new Map<number, Card>();
    const main = buildValidMain(39, index);
    const raigeki = makeCard(12580477, {
      name: 'Raigeki',
      banlist: { tcg: 'semi-limited', ocg: 'unlimited' },
    });
    index.set(raigeki.id, raigeki);

    const rules = getFormatRules('tcg', {
      tcg: {
        effectiveDate: '2026-12-15',
        changesByName: { Raigeki: 'limited', 'Unchanged Card': 'unlimited' },
      },
    });

    const res = validateDeck({ main: [...main, raigeki.id], extra: [], side: [] }, index, rules);
    expect(res.valid).toBe(true);
    expect(res.issues).toEqual([
      {
        severity: 'warning',
        code: 'banlist-upcoming-change',
        cardIds: [raigeki.id],
        messageKey: 'validation.banlistUpcomingChange',
        params: {
          cardName: 'Raigeki',
          currentStatus: 'semi-limited',
          upcomingStatus: 'limited',
          effectiveDate: '2026-12-15',
        },
      },
    ]);

    const noUpcomingRules = getFormatRules('ocg', {
      tcg: { effectiveDate: '2026-12-15', changesByName: { Raigeki: 'limited' } },
    });
    expect(noUpcomingRules.upcomingBanlist).toBeUndefined();
  });

  it('AC-4.1 & FR-003: reports wrong-zone, unplayable-card (Token), and unknown-card warning', () => {
    const index = new Map<number, Card>();
    const main = buildValidMain(37, index);
    const fusion = makeCard(4001, { name: 'Fusion in Main', frameType: 'fusion' });
    const mainInExtra = makeCard(4002, { name: 'Main in Extra', frameType: 'spell' });
    const token = makeCard(4003, { name: 'Token Card', frameType: 'token', isToken: true });
    index.set(fusion.id, fusion);
    index.set(mainInExtra.id, mainInExtra);
    index.set(token.id, token);

    const deck: DeckLists = {
      main: [...main, fusion.id, token.id, token.id, 999999, 999999],
      extra: [mainInExtra.id],
      side: [fusion.id],
    };

    const res = validateDeck(deck, index, TCG_FORMAT_RULES);
    expect(res.valid).toBe(false);
    expect(res.issues.filter((i) => i.code === 'wrong-zone')).toHaveLength(2);
    expect(res.issues.filter((i) => i.code === 'unplayable-card')).toHaveLength(1);
    expect(res.issues.filter((i) => i.code === 'unknown-card')).toHaveLength(1);
  });

  it('NFR-001: validates a 75-card deck in under 5 ms', () => {
    const index = new Map<number, Card>();
    const main = buildValidMain(45, index);
    const extra = Array.from({ length: 15 }, (_, idx) => {
      const id = 20_000 + idx;
      index.set(id, makeCard(id, { frameType: 'xyz' }));
      return id;
    });
    const side = Array.from({ length: 15 }, (_, idx) => {
      const id = 30_000 + idx;
      index.set(id, makeCard(id));
      return id;
    });

    const start = performance.now();
    const res = validateDeck({ main, extra, side }, index, TCG_FORMAT_RULES);
    const elapsedMs = performance.now() - start;

    expect(res.valid).toBe(true);
    expect(elapsedMs).toBeLessThan(5);
  });
});
