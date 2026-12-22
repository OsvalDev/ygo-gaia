import { describe, expect, it } from 'vitest';

import type { Card, FrameType } from './card.js';
import {
  addCardToDeck,
  computeDeckCounts,
  createEmptyDeck,
  moveCardBetweenZones,
  removeCardFromDeck,
  reorderZone,
  resolveDefaultZone,
  sortZone,
} from './deck.js';
import { isErr, isOk } from './result.js';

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
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    rank: null,
    linkRating: null,
    linkMarkers: [],
    pendulumScale: null,
    atk: 1500,
    def: 1200,
    archetypes: [],
    banlist: { tcg: 'unlimited', ocg: 'unlimited' },
    image: { small: null, large: null, cropped: null },
    ...overrides,
  };
}

describe('deck domain mutations', () => {
  it('AC-2.1: routes Extra Deck frames to extra and Pendulum Main monsters to main', () => {
    const extraFrames: FrameType[] = [
      'fusion',
      'synchro',
      'xyz',
      'link',
      'pendulum-fusion',
      'pendulum-synchro',
      'pendulum-xyz',
    ];
    for (const frameType of extraFrames) {
      expect(resolveDefaultZone({ frameType })).toBe('extra');
    }

    const mainFrames: FrameType[] = [
      'normal',
      'effect',
      'ritual',
      'spell',
      'trap',
      'pendulum-normal',
      'pendulum-effect',
      'pendulum-ritual',
    ];
    for (const frameType of mainFrames) {
      expect(resolveDefaultZone({ frameType })).toBe('main');
    }
  });

  it('AC-2.2 & AC-6.1: adds, blocks Tokens, moves to Side, removes, and reorders', () => {
    let deck = createEmptyDeck({ id: 'd1', name: 'Test Deck', now: '2026-11-30T00:00:00Z' });
    const monster = makeCard(100, { name: 'Dark Magician', frameType: 'normal', level: 7 });
    const fusion = makeCard(200, { name: 'Dark Paladin', frameType: 'fusion', level: 8 });
    const token = makeCard(300, { name: 'Sheep Token', frameType: 'token', isToken: true });

    const tokenRes = addCardToDeck(deck, token, 'main');
    expect(isErr(tokenRes) && tokenRes.error).toBe('token-not-allowed');

    const r1 = addCardToDeck(deck, monster, undefined, '2026-11-30T00:01:00Z');
    expect(isOk(r1)).toBe(true);
    if (!isOk(r1)) return;
    deck = r1.value;
    expect(deck.main).toEqual([100]);

    const r2 = addCardToDeck(deck, fusion);
    expect(isOk(r2)).toBe(true);
    if (!isOk(r2)) return;
    deck = r2.value;
    expect(deck.extra).toEqual([200]);

    const r3 = moveCardBetweenZones(deck, 'main', 0, 'side');
    expect(isOk(r3)).toBe(true);
    if (!isOk(r3)) return;
    deck = r3.value;
    expect(deck.main).toEqual([]);
    expect(deck.side).toEqual([100]);

    const r4 = addCardToDeck(deck, monster, 'side');
    expect(isOk(r4)).toBe(true);
    if (!isOk(r4)) return;
    deck = r4.value;
    const r5 = addCardToDeck(deck, fusion, 'side');
    expect(isOk(r5)).toBe(true);
    if (!isOk(r5)) return;
    deck = r5.value;

    const reordered = reorderZone(deck, 'side', 2, 0);
    expect(isOk(reordered) && reordered.value.side).toEqual([200, 100, 100]);

    const sameSpot = reorderZone(deck, 'side', 0, 0);
    expect(isOk(sameSpot) && sameSpot.value).toBe(deck);

    const removed = removeCardFromDeck(deck, 'side', 0);
    expect(isOk(removed) && removed.value.side).toEqual([100, 200]);
  });

  it('rejects invalid indices across remove, move, and reorder', () => {
    const deck = createEmptyDeck({ id: 'd1', name: 'Empty' });
    expect(isErr(removeCardFromDeck(deck, 'main', 0))).toBe(true);
    expect(isErr(moveCardBetweenZones(deck, 'main', -1, 'side'))).toBe(true);
    expect(isErr(reorderZone(deck, 'main', 0, 1))).toBe(true);
  });

  it('enforces the Main, Extra, and Side deck size limits', () => {
    const card = makeCard(1);
    const fullDeck = {
      ...createEmptyDeck({ id: 'd1', name: 'Full' }),
      main: Array.from({ length: 60 }, (_, index) => index),
      extra: Array.from({ length: 15 }, (_, index) => index),
      side: Array.from({ length: 15 }, (_, index) => index),
    };

    expect(addCardToDeck(fullDeck, card, 'main')).toEqual({ ok: false, error: 'zone-full' });
    expect(addCardToDeck(fullDeck, card, 'extra')).toEqual({ ok: false, error: 'zone-full' });
    expect(addCardToDeck(fullDeck, card, 'side')).toEqual({ ok: false, error: 'zone-full' });
    expect(moveCardBetweenZones(fullDeck, 'side', 0, 'main')).toEqual({
      ok: false,
      error: 'zone-full',
    });
  });

  it('AC-5.1 & FR-004: computes counts/breakdown and sorts by type, name, and level', () => {
    const monsterA = makeCard(1, { name: 'Alpha', frameType: 'effect', level: 4 });
    const monsterB = makeCard(2, { name: 'Beta', frameType: 'normal', level: 8 });
    const spell = makeCard(3, { name: 'Spell', frameType: 'spell', level: null });
    const trap = makeCard(4, { name: 'Trap', frameType: 'trap', level: null });
    const index = new Map<number, Card>([
      [1, monsterA],
      [2, monsterB],
      [3, spell],
      [4, trap],
    ]);

    const deck = {
      ...createEmptyDeck({ id: 'd1', name: 'Sort' }),
      main: [4, 1, 3, 2, 999],
      extra: [],
      side: [3],
    };

    expect(computeDeckCounts(deck, index)).toEqual({
      main: 5,
      extra: 0,
      side: 1,
      breakdown: { monster: 2, spell: 2, trap: 1, unknown: 1 },
    });

    expect(sortZone(deck, 'main', index, 'type').main).toEqual([2, 1, 3, 4, 999]);
    expect(sortZone(deck, 'main', index, 'name').main).toEqual([999, 1, 2, 3, 4]);
    expect(sortZone(deck, 'main', index, 'level').main).toEqual([2, 1, 999, 3, 4]);

    const sameZoneMoved = moveCardBetweenZones(deck, 'main', 0, 'main', 1);
    expect(isOk(sameZoneMoved) && sameZoneMoved.value.main[1]).toBe(4);
    const sameZoneDefault = moveCardBetweenZones(deck, 'main', 0, 'main');
    expect(isOk(sameZoneDefault) && sameZoneDefault.value.main[4]).toBe(4);

    const xyz = makeCard(5, { name: 'Xyz', frameType: 'xyz', level: null, rank: 4 });
    const link = makeCard(6, { name: 'Link', frameType: 'link', level: null, linkRating: 2 });
    const effHigh = makeCard(7, { name: 'SameName', frameType: 'effect', level: 8 });
    const effLow = makeCard(8, { name: 'SameName', frameType: 'effect', level: 4 });
    const effLowAlt = makeCard(9, { name: 'SameName', frameType: 'effect', level: 4 });
    const extraIndex = new Map<number, Card>([
      [5, xyz],
      [6, link],
      [7, effHigh],
      [8, effLow],
      [9, effLowAlt],
    ]);
    const extraDeck = {
      ...createEmptyDeck({ id: 'd2', name: 'Extra' }),
      extra: [6, 5],
      main: [9, 8, 7],
    };
    expect(sortZone(extraDeck, 'extra', extraIndex, 'level').extra).toEqual([5, 6]);
    expect(sortZone(extraDeck, 'extra', extraIndex, 'type').extra).toEqual([5, 6]);
    expect(sortZone(extraDeck, 'main', extraIndex, 'type').main).toEqual([7, 8, 9]);
  });
});
