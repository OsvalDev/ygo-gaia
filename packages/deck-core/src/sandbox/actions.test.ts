import { describe, expect, it } from 'vitest';

import { applySandboxAction, isValidTargetForPileOrSlot } from './actions.js';
import { createSandboxState, findCardLocation } from './board.js';

const DECK = {
  id: 'deck-test',
  main: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  extra: [100, 101],
};

describe('sandbox actions', () => {
  it('draws 1/5/6 cards, mills top card, and moves cards between zones', () => {
    let state = createSandboxState(DECK, { seed: 7, shuffle: false });
    state = applySandboxAction(state, { type: 'draw', count: 5 });
    expect(state.hand).toHaveLength(5);
    expect(state.mainDeck).toHaveLength(5);

    state = applySandboxAction(state, { type: 'millTop' });
    expect(state.gy).toHaveLength(1);
    expect(state.mainDeck).toHaveLength(4);

    const cardId = state.hand[0]?.instanceId ?? '';
    expect(cardId).not.toBe('');
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: cardId,
      target: { zone: 'mmz', index: 2 },
    });
    expect(state.mmz[2]?.instanceId).toBe(cardId);
    expect(state.hand).toHaveLength(4);

    // Move to bottom of main deck
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: cardId,
      target: { zone: 'mainDeck' },
      position: 'bottom',
    });
    expect(state.mmz[2]).toBeNull();
    expect(state.mainDeck[state.mainDeck.length - 1]?.instanceId).toBe(cardId);
  });

  it('swaps cards when moving between occupied single-slot zones', () => {
    let state = createSandboxState(DECK, { seed: 7, shuffle: false });
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'main-0',
      target: { zone: 'mmz', index: 0 },
    });
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'main-1',
      target: { zone: 'mmz', index: 1 },
    });
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'main-0',
      target: { zone: 'mmz', index: 1 },
    });
    expect(state.mmz[0]?.instanceId).toBe('main-1');
    expect(state.mmz[1]?.instanceId).toBe('main-0');
  });

  it('updates position, orientation, counters, and notes', () => {
    let state = createSandboxState(DECK, { seed: 7, shuffle: false });
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'main-0',
      target: { zone: 'mmz', index: 0 },
    });
    state = applySandboxAction(state, {
      type: 'setPosition',
      instanceId: 'main-0',
      position: 'defense',
    });
    state = applySandboxAction(state, { type: 'toggleOrientation', instanceId: 'main-0' });
    state = applySandboxAction(state, {
      type: 'adjustCounter',
      instanceId: 'main-0',
      counterName: 'Spell',
      delta: 2,
    });
    state = applySandboxAction(state, {
      type: 'adjustCounter',
      instanceId: 'main-0',
      counterName: 'Bushido',
      delta: 1,
    });
    state = applySandboxAction(state, {
      type: 'adjustCounter',
      instanceId: 'main-0',
      counterName: 'Spell',
      delta: -2,
    });
    state = applySandboxAction(state, {
      type: 'setNote',
      instanceId: 'main-0',
      note: 'Negated',
    });

    const card = state.mmz[0];
    expect(card).not.toBeNull();
    expect(card?.position).toBe('defense');
    expect(card?.orientation).toBe('face-down');
    expect(card?.counters).toEqual({ Bushido: 1 });
    expect(card?.note).toBe('Negated');
  });

  it('attaches and detaches Xyz materials and moves materials to GY if host leaves field', () => {
    let state = createSandboxState(DECK, { seed: 7, shuffle: false });
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'extra-0',
      target: { zone: 'emz', index: 0 },
    });
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'main-0',
      target: { zone: 'mmz', index: 0 },
    });
    state = applySandboxAction(state, {
      type: 'attachXyzMaterial',
      materialInstanceId: 'main-0',
      hostInstanceId: 'extra-0',
    });
    state = applySandboxAction(state, {
      type: 'attachXyzMaterial',
      materialInstanceId: 'main-1',
      hostInstanceId: 'extra-0',
    });

    expect(state.mmz[0]).toBeNull();
    expect(state.emz[0]?.xyzMaterials.map((m) => m.instanceId)).toEqual(['main-0', 'main-1']);

    state = applySandboxAction(state, {
      type: 'detachXyzMaterial',
      hostInstanceId: 'extra-0',
      materialInstanceId: 'main-0',
      target: { zone: 'gy' },
    });
    expect(state.gy.map((c) => c.instanceId)).toContain('main-0');
    expect(state.emz[0]?.xyzMaterials.map((m) => m.instanceId)).toEqual(['main-1']);

    // Moving host to extraDeck sends remaining material to GY
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'extra-0',
      target: { zone: 'extraDeck' },
    });
    expect(state.emz[0]).toBeNull();
    expect(state.gy.map((c) => c.instanceId)).toContain('main-1');
    expect(findCardLocation(state, 'extra-0')?.ref).toEqual({ zone: 'extraDeck' });
  });

  it('spawns tokens in monster zones and deletes them when removed or moved off-field', () => {
    let state = createSandboxState(DECK, { seed: 7, shuffle: false });
    state = applySandboxAction(state, {
      type: 'spawnToken',
      target: { zone: 'mmz', index: 1 },
      spec: { name: 'Sheep Token', atk: 0, def: 0, level: 1 },
    });
    expect(state.mmz[1]?.isToken).toBe(true);
    const tokenId = state.mmz[1]?.instanceId ?? '';
    expect(tokenId).not.toBe('');

    // Moving token to GY deletes it instead of putting it in GY
    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: tokenId,
      target: { zone: 'gy' },
    });
    expect(state.mmz[1]).toBeNull();
    expect(state.gy).toHaveLength(0);

    // Spawn and removeToken
    state = applySandboxAction(state, {
      type: 'spawnToken',
      target: { zone: 'emz', index: 1 },
      spec: { name: 'Nibiru Token', atk: 3000, def: 3000, level: 11 },
    });
    const token2Id = state.emz[1]?.instanceId ?? '';
    expect(token2Id).not.toBe('');
    state = applySandboxAction(state, { type: 'removeToken', instanceId: token2Id });
    expect(state.emz[1]).toBeNull();
  });

  it('updates duel utilities (LP, coin, d6, turn, phase) and resets cleanly', () => {
    let state = createSandboxState(DECK, { seed: 55, shuffle: false });
    state = applySandboxAction(state, { type: 'adjustLp', delta: -1500 });
    expect(state.utilities.lp).toBe(6500);

    state = applySandboxAction(state, { type: 'halveLp' });
    expect(state.utilities.lp).toBe(3250);

    state = applySandboxAction(state, { type: 'setLp', lp: -50 });
    expect(state.utilities.lp).toBe(0);

    state = applySandboxAction(state, { type: 'flipCoin' });
    expect(['heads', 'tails']).toContain(state.utilities.lastCoin);

    state = applySandboxAction(state, { type: 'rollDie' });
    expect(state.utilities.lastDie).toBeGreaterThanOrEqual(1);
    expect(state.utilities.lastDie).toBeLessThanOrEqual(6);

    state = applySandboxAction(state, { type: 'setPhase', phase: 'MP1' });
    expect(state.utilities.phase).toBe('MP1');

    state = applySandboxAction(state, { type: 'nextTurn' });
    expect(state.utilities.turn).toBe(2);
    expect(state.utilities.phase).toBe('DP');

    state = applySandboxAction(state, { type: 'reset', seed: 99 });
    expect(state.utilities).toEqual({ lp: 8000, turn: 1, phase: 'DP' });
    expect(state.mainDeck).toHaveLength(10);
    expect(state.extraDeck).toHaveLength(2);
  });

  it('handles edge cases cleanly as no-ops without throwing', () => {
    const emptyState = createSandboxState({ id: 'empty', main: [], extra: [] }, { seed: 1 });
    expect(applySandboxAction(emptyState, { type: 'draw', count: 1 })).toEqual(emptyState);
    expect(applySandboxAction(emptyState, { type: 'millTop' })).toEqual(emptyState);

    let state = createSandboxState(DECK, { seed: 7, shuffle: false });
    // Moving missing card or moving to same single-slot zone
    expect(
      applySandboxAction(state, {
        type: 'moveCard',
        instanceId: 'missing',
        target: { zone: 'gy' },
      }),
    ).toBe(state);

    state = applySandboxAction(state, {
      type: 'moveCard',
      instanceId: 'main-0',
      target: { zone: 'mmz', index: 0 },
    });
    expect(
      applySandboxAction(state, {
        type: 'moveCard',
        instanceId: 'main-0',
        target: { zone: 'mmz', index: 0 },
      }),
    ).toBe(state);

    // Moving from pile into an occupied single-slot zone is a no-op
    expect(
      applySandboxAction(state, {
        type: 'moveCard',
        instanceId: 'main-1',
        target: { zone: 'mmz', index: 0 },
      }),
    ).toBe(state);

    // Invalid counter/LP/token/Xyz edge cases
    expect(
      applySandboxAction(state, {
        type: 'adjustCounter',
        instanceId: 'main-0',
        counterName: '   ',
        delta: 1,
      }),
    ).toBe(state);
    expect(applySandboxAction(state, { type: 'setLp', lp: Number.NaN })).toBe(state);
    expect(
      applySandboxAction(state, {
        type: 'spawnToken',
        target: { zone: 'stz', index: 0 },
        spec: { name: 'Bad', atk: 0, def: 0, level: 1 },
      }),
    ).toBe(state);
    expect(applySandboxAction(state, { type: 'removeToken', instanceId: 'main-0' })).toBe(state);
    expect(
      applySandboxAction(state, {
        type: 'attachXyzMaterial',
        materialInstanceId: 'main-0',
        hostInstanceId: 'main-0',
      }),
    ).toBe(state);
    expect(
      applySandboxAction(state, {
        type: 'detachXyzMaterial',
        hostInstanceId: 'main-0',
        materialInstanceId: 'missing',
        target: { zone: 'gy' },
      }),
    ).toBe(state);
    expect(isValidTargetForPileOrSlot({ zone: 'gy' })).toBe(true);
    expect(isValidTargetForPileOrSlot({ zone: 'mmz', index: 0 })).toBe(true);
  });
});
