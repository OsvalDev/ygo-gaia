import { describe, expect, it } from 'vitest';

import {
  collectAllNonTokenInstanceIds,
  createSandboxState,
  DEFAULT_LP,
  findCardLocation,
  getSingleSlotCard,
  isFieldZoneRef,
  isMonsterZone,
  isPileZone,
  isSameZoneRef,
  isSingleSlotZone,
  setSingleSlotCard,
} from './board.js';

const SAMPLE_DECK = {
  id: 'deck-1',
  main: [101, 102, 103, 104, 105, 106, 107],
  extra: [201, 202],
};

describe('sandbox board', () => {
  it('initializes all standard zones, piles, and default utilities', () => {
    const state = createSandboxState(SAMPLE_DECK, { seed: 42, shuffle: false });
    expect(state.mmz).toHaveLength(5);
    expect(state.stz).toHaveLength(5);
    expect(state.emz).toHaveLength(2);
    expect(state.field).toBeNull();
    expect(state.gy).toEqual([]);
    expect(state.banished).toEqual([]);
    expect(state.hand).toEqual([]);
    expect(state.mainDeck.map((c) => c.cardId)).toEqual(SAMPLE_DECK.main);
    expect(state.extraDeck.map((c) => c.cardId)).toEqual(SAMPLE_DECK.extra);
    expect(state.utilities).toEqual({ lp: DEFAULT_LP, turn: 1, phase: 'DP' });
  });

  it('produces identical shuffled decks for identical seeds', () => {
    const a = createSandboxState(SAMPLE_DECK, { seed: 12345, shuffle: true });
    const b = createSandboxState(SAMPLE_DECK, { seed: 12345, shuffle: true });
    const c = createSandboxState(SAMPLE_DECK, { seed: 99999, shuffle: true });

    expect(a.mainDeck.map((card) => card.instanceId)).toEqual(
      b.mainDeck.map((card) => card.instanceId),
    );
    expect(a.mainDeck.map((card) => card.instanceId)).not.toEqual(
      c.mainDeck.map((card) => card.instanceId),
    );
  });

  it('handles zone predicates and location lookups', () => {
    const state = createSandboxState(SAMPLE_DECK, { seed: 1, shuffle: false });
    expect(isMonsterZone({ zone: 'mmz', index: 0 })).toBe(true);
    expect(isMonsterZone({ zone: 'emz', index: 1 })).toBe(true);
    expect(isMonsterZone({ zone: 'stz', index: 0 })).toBe(false);
    expect(isSingleSlotZone({ zone: 'field' })).toBe(true);
    expect(isFieldZoneRef({ zone: 'stz', index: 2 })).toBe(true);
    expect(isPileZone({ zone: 'gy' })).toBe(true);
    expect(isSameZoneRef({ zone: 'mmz', index: 1 }, { zone: 'mmz', index: 1 })).toBe(true);
    expect(isSameZoneRef({ zone: 'mmz', index: 1 }, { zone: 'mmz', index: 2 })).toBe(false);
    expect(isSameZoneRef({ zone: 'mmz', index: 1 }, { zone: 'stz', index: 1 })).toBe(false);

    expect(getSingleSlotCard(state, { zone: 'mmz', index: 0 })).toBeNull();
    expect(getSingleSlotCard(state, { zone: 'stz', index: 0 })).toBeNull();
    expect(getSingleSlotCard(state, { zone: 'emz', index: 0 })).toBeNull();
    expect(getSingleSlotCard(state, { zone: 'field' })).toBeNull();
    expect(isSameZoneRef({ zone: 'stz', index: 0 }, { zone: 'stz', index: 0 })).toBe(true);
    expect(isSameZoneRef({ zone: 'stz', index: 0 }, { zone: 'stz', index: 1 })).toBe(false);
    expect(isSameZoneRef({ zone: 'emz', index: 0 }, { zone: 'emz', index: 0 })).toBe(true);
    expect(isSameZoneRef({ zone: 'emz', index: 0 }, { zone: 'emz', index: 1 })).toBe(false);
    expect(isSameZoneRef({ zone: 'field' }, { zone: 'field' })).toBe(true);
    expect(findCardLocation(state, 'main-0')?.ref).toEqual({ zone: 'mainDeck' });
    expect(findCardLocation(state, 'extra-1')?.ref).toEqual({ zone: 'extraDeck' });
    expect(findCardLocation(state, 'missing')).toBeNull();
    expect(collectAllNonTokenInstanceIds(state)).toHaveLength(9);

    // Verify field/stz/emz locations are found when occupied
    const c0 = state.mainDeck[0];
    const c1 = state.mainDeck[1];
    const e0 = state.extraDeck[0];
    expect(c0).toBeDefined();
    expect(c1).toBeDefined();
    expect(e0).toBeDefined();
    if (c0 !== undefined && c1 !== undefined && e0 !== undefined) {
      let occupied = setSingleSlotCard(state, { zone: 'field' }, c0);
      occupied = setSingleSlotCard(occupied, { zone: 'stz', index: 2 }, c1);
      occupied = setSingleSlotCard(occupied, { zone: 'emz', index: 1 }, e0);
      expect(findCardLocation(occupied, c0.instanceId)?.ref).toEqual({
        zone: 'field',
      });
      expect(findCardLocation(occupied, c1.instanceId)?.ref).toEqual({
        zone: 'stz',
        index: 2,
      });
      expect(findCardLocation(occupied, e0.instanceId)?.ref).toEqual({
        zone: 'emz',
        index: 1,
      });
    }
  });
});
