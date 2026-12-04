import { describe, expect, it } from 'vitest';

import { LOCATION, PHASE, POS } from '../protocol/constants.js';

import { applyEngineMessage, createInitialDuelState, mapEnginePhase } from './reducer.js';

describe('DuelBoardState reducer', () => {
  it('maps all DuelPhaseCodes cleanly', () => {
    expect(mapEnginePhase(PHASE.DRAW)).toBe('DP');
    expect(mapEnginePhase(PHASE.STANDBY)).toBe('SP');
    expect(mapEnginePhase(PHASE.MAIN1)).toBe('MP1');
    expect(mapEnginePhase(PHASE.BATTLE_START)).toBe('BP');
    expect(mapEnginePhase(PHASE.MAIN2)).toBe('MP2');
    expect(mapEnginePhase(PHASE.END)).toBe('EP');
    expect(mapEnginePhase(0x9999)).toBe('MP1');
  });

  it('tracks duel start, draws, moves across zones, chains, LP updates, and win', () => {
    let state = createInitialDuelState();

    ({ state } = applyEngineMessage(state, {
      type: 'start',
      playerType: 0,
      lp: [8000, 8000],
      deckCount: [40, 40],
      extraCount: [15, 0],
    }));
    expect(state.started).toBe(true);
    expect(state.players[0].mainDeckCount).toBe(40);

    ({ state } = applyEngineMessage(state, { type: 'new_turn', player: 0 }));
    ({ state } = applyEngineMessage(state, { type: 'new_phase', phase: PHASE.MAIN1 }));
    expect(state.phase).toBe('MP1');

    ({ state } = applyEngineMessage(state, {
      type: 'draw',
      player: 0,
      cards: [89631139, 55144522],
    }));
    expect(state.players[0].hand).toHaveLength(2);
    expect(state.players[0].mainDeckCount).toBe(38);

    // Move first hand card to MMZ 2
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 89631139,
      from: { controller: 0, location: LOCATION.HAND, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.MZONE, sequence: 2, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].hand).toHaveLength(1);
    expect(state.players[0].mmz[2]?.code).toBe(89631139);

    // Position change
    ({ state } = applyEngineMessage(state, {
      type: 'pos_change',
      code: 89631139,
      controller: 0,
      location: LOCATION.MZONE,
      sequence: 2,
      prevPosition: POS.FACEUP_ATTACK,
      newPosition: POS.FACEUP_DEFENSE,
    }));
    expect(state.players[0].mmz[2]?.position).toBe('defense');

    // Summoning announcement
    const summonRes = applyEngineMessage(
      state,
      {
        type: 'summoning',
        code: 89631139,
        location: {
          controller: 0,
          location: LOCATION.MZONE,
          sequence: 2,
          position: POS.FACEUP_ATTACK,
        },
      },
      () => 'Blue-Eyes White Dragon',
    );
    state = summonRes.state;
    expect(summonRes.announcement).toBe('Player Normal Summoned Blue-Eyes White Dragon.');

    // Chain lifecycle
    ({ state } = applyEngineMessage(state, {
      type: 'chaining',
      code: 55144522,
      location: {
        controller: 0,
        location: LOCATION.SZONE,
        sequence: 0,
        position: POS.FACEUP_ATTACK,
      },
      triggeringController: 0,
      triggeringLocation: LOCATION.SZONE,
      triggeringSequence: 0,
      descriptionId: 0,
      chainCount: 1,
    }));
    expect(state.chain).toHaveLength(1);
    ({ state } = applyEngineMessage(state, { type: 'chain_solving', chainCount: 1 }));
    expect(state.chain[0]?.resolving).toBe(true);
    ({ state } = applyEngineMessage(state, { type: 'chain_solved', chainCount: 1 }));
    expect(state.chain[0]?.solved).toBe(true);
    ({ state } = applyEngineMessage(state, { type: 'chain_end' }));
    expect(state.chain).toHaveLength(0);

    // LP damage & recover
    ({ state } = applyEngineMessage(state, { type: 'damage', player: 1, amount: 3000 }));
    expect(state.lp[1]).toBe(5000);
    ({ state } = applyEngineMessage(state, { type: 'recover', player: 0, amount: 500 }));
    expect(state.lp[0]).toBe(8500);

    // Move monster to GY and field spell to Field Zone
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 89631139,
      from: { controller: 0, location: LOCATION.MZONE, sequence: 2, position: POS.FACEUP_DEFENSE },
      to: { controller: 0, location: LOCATION.GRAVE, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].mmz[2]).toBeNull();
    expect(state.players[0].gy).toHaveLength(1);

    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 168917,
      from: { controller: 0, location: LOCATION.HAND, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.SZONE, sequence: 5, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].field?.code).toBe(168917);

    // Win clears prompt
    ({ state } = applyEngineMessage(state, { type: 'win', player: 0, reason: 1 }));
    expect(state.winner).toEqual({ player: 0, reason: 1 });
    expect(state.activePrompt).toBeNull();
  });

  it('handles moves across EMZ, STZ, Banished, Deck, Extra, SZONE pos_change, set, spsummon, and unknown', () => {
    let state = createInitialDuelState();
    ({ state } = applyEngineMessage(state, {
      type: 'start',
      playerType: 0,
      lp: [8000, 8000],
      deckCount: [40, 40],
      extraCount: [15, 15],
    }));

    // Draw for opponent (face-down in hand) & turn 2
    ({ state } = applyEngineMessage(state, { type: 'new_turn', player: 1 }));
    ({ state } = applyEngineMessage(state, { type: 'draw', player: 1, cards: [0] }));
    expect(state.players[1].hand[0]?.orientation).toBe('face-down');

    // Extra Deck -> EMZ 0 (seq 5) -> Banished -> Deck
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 1861629,
      from: {
        controller: 0,
        location: LOCATION.EXTRA,
        sequence: 0,
        position: POS.FACEDOWN_DEFENSE,
      },
      to: { controller: 0, location: LOCATION.MZONE, sequence: 5, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].emz[0]?.code).toBe(1861629);
    expect(state.players[0].extraDeckCount).toBe(14);

    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 1861629,
      from: { controller: 0, location: LOCATION.MZONE, sequence: 5, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.REMOVED, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].emz[0]).toBeNull();
    expect(state.players[0].banished).toHaveLength(1);

    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 1861629,
      from: { controller: 0, location: LOCATION.REMOVED, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.EXTRA, sequence: 0, position: POS.FACEDOWN_DEFENSE },
      reason: 0,
    }));
    expect(state.players[0].banished).toHaveLength(0);
    expect(state.players[0].extraDeckCount).toBe(15);

    // Deck -> SZONE 1 -> pos_change -> GY -> Deck
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 55144522,
      from: { controller: 0, location: LOCATION.DECK, sequence: 0, position: POS.FACEDOWN_DEFENSE },
      to: { controller: 0, location: LOCATION.SZONE, sequence: 1, position: POS.FACEDOWN_DEFENSE },
      reason: 0,
    }));
    expect(state.players[0].stz[1]?.orientation).toBe('face-down');

    ({ state } = applyEngineMessage(state, {
      type: 'pos_change',
      code: 55144522,
      controller: 0,
      location: LOCATION.SZONE,
      sequence: 1,
      prevPosition: POS.FACEDOWN_DEFENSE,
      newPosition: POS.FACEUP_ATTACK,
    }));
    expect(state.players[0].stz[1]?.orientation).toBe('face-up');

    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 55144522,
      from: { controller: 0, location: LOCATION.SZONE, sequence: 1, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.GRAVE, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 55144522,
      from: { controller: 0, location: LOCATION.GRAVE, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.DECK, sequence: 0, position: POS.FACEDOWN_DEFENSE },
      reason: 0,
    }));
    expect(state.players[0].gy).toHaveLength(0);

    // Field Zone removal & Hand removal
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 168917,
      from: { controller: 0, location: 0, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.SZONE, sequence: 5, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 168917,
      from: { controller: 0, location: LOCATION.SZONE, sequence: 5, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: 0, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].field).toBeNull();

    // Set, spsummoning, prompt, unknown
    const setRes = applyEngineMessage(state, {
      type: 'set',
      code: 55144522,
      location: {
        controller: 0,
        location: LOCATION.SZONE,
        sequence: 0,
        position: POS.FACEDOWN_DEFENSE,
      },
    });
    expect(setRes.announcement).toBe('Player set a card.');

    const spRes = applyEngineMessage(setRes.state, {
      type: 'spsummoning',
      code: 0,
      location: {
        controller: 1,
        location: LOCATION.MZONE,
        sequence: 0,
        position: POS.FACEUP_ATTACK,
      },
    });
    expect(spRes.announcement).toBe('Opponent Special Summoned Unknown card.');

    const promptRes = applyEngineMessage(spRes.state, {
      type: 'prompt',
      prompt: { kind: 'select_yesno', player: 0, descriptionId: 1 },
    });
    expect(promptRes.state.activePrompt?.kind).toBe('select_yesno');

    const unkRes = applyEngineMessage(promptRes.state, {
      type: 'unknown',
      msgId: 255,
      rawLength: 0,
    });
    expect(unkRes.announcement).toBeNull();

    // Move to Hand & from Overlay (unhandled location) + code: 0 preservation
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 89631139,
      from: { controller: 0, location: 0x80, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.HAND, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 0,
      from: { controller: 0, location: LOCATION.HAND, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.MZONE, sequence: 6, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].emz[1]?.code).toBe(89631139);

    // pos_change on empty MMZ & non-matching chain_solving
    ({ state } = applyEngineMessage(state, {
      type: 'pos_change',
      code: 89631139,
      controller: 1,
      location: LOCATION.MZONE,
      sequence: 0,
      prevPosition: POS.FACEUP_ATTACK,
      newPosition: POS.FACEUP_DEFENSE,
    }));
    ({ state } = applyEngineMessage(state, {
      type: 'chaining',
      code: 55144522,
      location: {
        controller: 0,
        location: LOCATION.SZONE,
        sequence: 0,
        position: POS.FACEUP_ATTACK,
      },
      triggeringController: 0,
      triggeringLocation: LOCATION.SZONE,
      triggeringSequence: 0,
      descriptionId: 0,
      chainCount: 1,
    }));
    ({ state } = applyEngineMessage(state, { type: 'chain_solving', chainCount: 2 }));
    ({ state } = applyEngineMessage(state, { type: 'chain_solved', chainCount: 2 }));
    expect(state.chain[0]?.resolving).toBe(false);

    // Damage to player 0 and recover for player 1
    ({ state } = applyEngineMessage(state, { type: 'damage', player: 0, amount: 400 }));
    ({ state } = applyEngineMessage(state, { type: 'recover', player: 1, amount: 200 }));
    expect(state.lp[0]).toBe(7600);
    expect(state.lp[1]).toBe(8200);
  });

  it('tracks pay_lpcost and lp_update for both players', () => {
    let state = createInitialDuelState();

    const pay0 = applyEngineMessage(state, { type: 'pay_lpcost', player: 0, amount: 1000 });
    state = pay0.state;
    expect(state.lp[0]).toBe(7000);
    expect(pay0.announcement).toBe('Player paid 1000 LP.');

    const pay1 = applyEngineMessage(state, { type: 'pay_lpcost', player: 1, amount: 9000 });
    state = pay1.state;
    expect(state.lp[1]).toBe(0);
    expect(pay1.announcement).toBe('Opponent paid 9000 LP.');

    ({ state } = applyEngineMessage(state, { type: 'lp_update', player: 0, lp: 4000 }));
    ({ state } = applyEngineMessage(state, { type: 'lp_update', player: 1, lp: 6500 }));
    expect(state.lp).toEqual([4000, 6500]);
  });

  it('updates live field_stats on MMZ and EMZ and clears them on move', () => {
    let state = createInitialDuelState();

    // Place a monster in Player 0 MMZ[0] and EMZ[0] (sequence 5)
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 9396662,
      from: { controller: 0, location: LOCATION.HAND, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.MZONE, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 4066,
      from: { controller: 0, location: LOCATION.EXTRA, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.MZONE, sequence: 5, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));

    // Ignore non-MZONE updates
    ({ state } = applyEngineMessage(state, {
      type: 'field_stats',
      player: 0,
      location: LOCATION.SZONE,
      cards: [{ sequence: 0, level: 9 }],
    }));

    // Apply full stats to MMZ[0], partial stats to EMZ[0], and include empty/out-of-range sequences
    ({ state } = applyEngineMessage(state, {
      type: 'field_stats',
      player: 0,
      location: LOCATION.MZONE,
      cards: [
        { sequence: 0, level: 5, rank: 0, atk: 1500, def: 400 },
        { sequence: 1, level: 4 }, // empty slot
        { sequence: 5, rank: 4 }, // EMZ partial update
        { sequence: 7, level: 1 }, // out-of-range
      ],
    }));

    expect(state.players[0].mmz[0]?.currentLevel).toBe(5);
    expect(state.players[0].mmz[0]?.currentRank).toBe(0);
    expect(state.players[0].mmz[0]?.currentAtk).toBe(1500);
    expect(state.players[0].mmz[0]?.currentDef).toBe(400);
    expect(state.players[0].emz[0]?.currentRank).toBe(4);
    expect(state.players[0].emz[0]?.currentLevel).toBeUndefined();

    // Moving MMZ[0] to GY clears live stats
    ({ state } = applyEngineMessage(state, {
      type: 'move',
      code: 9396662,
      from: { controller: 0, location: LOCATION.MZONE, sequence: 0, position: POS.FACEUP_ATTACK },
      to: { controller: 0, location: LOCATION.GRAVE, sequence: 0, position: POS.FACEUP_ATTACK },
      reason: 0,
    }));
    expect(state.players[0].gy[0]?.currentLevel).toBeUndefined();
    expect(state.players[0].gy[0]?.currentAtk).toBeUndefined();
  });

  it('reorders hand slots on shuffle_hand while preserving instanceIds', () => {
    let state = createInitialDuelState();
    ({ state } = applyEngineMessage(state, {
      type: 'draw',
      player: 0,
      cards: [111, 222, 333],
    }));
    const id111 = state.players[0].hand[0]?.instanceId;
    const id222 = state.players[0].hand[1]?.instanceId;
    const id333 = state.players[0].hand[2]?.instanceId;

    ({ state } = applyEngineMessage(state, {
      type: 'shuffle_hand',
      player: 0,
      cards: [333, 111, 222],
    }));

    expect(state.players[0].hand.map((c) => c.code)).toEqual([333, 111, 222]);
    expect(state.players[0].hand.map((c) => c.instanceId)).toEqual([id333, id111, id222]);

    // Opponent shuffle_hand with a newly revealed code creates face-down slot
    ({ state } = applyEngineMessage(state, {
      type: 'shuffle_hand',
      player: 1,
      cards: [444],
    }));
    expect(state.players[1].hand).toHaveLength(1);
    expect(state.players[1].hand[0]?.code).toBe(444);
    expect(state.players[1].hand[0]?.orientation).toBe('face-down');
  });
});
