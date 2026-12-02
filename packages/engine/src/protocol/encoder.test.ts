import { describe, expect, it } from 'vitest';

import { BinaryReader } from './binary.js';
import { BATTLE_RESPONSE, IDLE_RESPONSE, LOCATION, POS } from './constants.js';
import { encodePlayerResponse } from './encoder.js';

describe('encodePlayerResponse', () => {
  it('encodes idle and battle integer responses', () => {
    expect(encodePlayerResponse({ kind: 'idle', action: 'summon', index: 2 })).toBe(
      IDLE_RESPONSE.SUMMON | (2 << 16),
    );
    expect(encodePlayerResponse({ kind: 'idle', action: 'spsummon', index: 1 })).toBe(
      IDLE_RESPONSE.SPSUMMON | (1 << 16),
    );
    expect(encodePlayerResponse({ kind: 'idle', action: 'reposition', index: 0 })).toBe(
      IDLE_RESPONSE.REPOSITION,
    );
    expect(encodePlayerResponse({ kind: 'idle', action: 'mset', index: 1 })).toBe(
      IDLE_RESPONSE.MSET | (1 << 16),
    );
    expect(encodePlayerResponse({ kind: 'idle', action: 'sset', index: 0 })).toBe(
      IDLE_RESPONSE.SSET,
    );
    expect(encodePlayerResponse({ kind: 'idle', action: 'activate', index: 3 })).toBe(
      IDLE_RESPONSE.ACTIVATE | (3 << 16),
    );
    expect(encodePlayerResponse({ kind: 'idle', action: 'to_bp' })).toBe(IDLE_RESPONSE.TO_BP);
    expect(encodePlayerResponse({ kind: 'idle', action: 'to_ep' })).toBe(IDLE_RESPONSE.TO_EP);
    expect(encodePlayerResponse({ kind: 'idle', action: 'shuffle_hand' })).toBe(
      IDLE_RESPONSE.SHUFFLE_HAND,
    );

    expect(encodePlayerResponse({ kind: 'battle', action: 'activate', index: 0 })).toBe(
      BATTLE_RESPONSE.ACTIVATE,
    );
    expect(encodePlayerResponse({ kind: 'battle', action: 'attack', index: 1 })).toBe(
      BATTLE_RESPONSE.ATTACK | (1 << 16),
    );
    expect(encodePlayerResponse({ kind: 'battle', action: 'to_mp2' })).toBe(BATTLE_RESPONSE.TO_MP2);
    expect(encodePlayerResponse({ kind: 'battle', action: 'to_ep' })).toBe(BATTLE_RESPONSE.TO_EP);
  });

  it('encodes chain, position, option, and yes/no scalar responses', () => {
    expect(encodePlayerResponse({ kind: 'chain', index: null })).toBe(-1);
    expect(encodePlayerResponse({ kind: 'chain', index: 0 })).toBe(0);
    expect(encodePlayerResponse({ kind: 'select_position', position: POS.FACEUP_ATTACK })).toBe(
      POS.FACEUP_ATTACK,
    );
    expect(encodePlayerResponse({ kind: 'select_option', index: 1 })).toBe(1);
    expect(encodePlayerResponse({ kind: 'select_yesno', yes: true })).toBe(1);
    expect(encodePlayerResponse({ kind: 'select_effectyn', yes: false })).toBe(0);
  });

  it('encodes byte-buffer responses for card, tribute, place, sum, and unselect', () => {
    const cardCancel = encodePlayerResponse({ kind: 'select_card', indices: null });
    expect(cardCancel).toBeInstanceOf(Uint8Array);
    expect(new BinaryReader(cardCancel as Uint8Array).readInt32()).toBe(-1);

    const tribute = encodePlayerResponse({ kind: 'select_tribute', indices: [0, 2] }) as Uint8Array;
    const tributeReader = new BinaryReader(tribute);
    expect([
      tributeReader.readInt32(),
      tributeReader.readInt32(),
      tributeReader.readInt32(),
      tributeReader.readInt32(),
    ]).toEqual([0, 2, 0, 2]);

    const place = encodePlayerResponse({
      kind: 'select_place',
      places: [{ player: 0, location: LOCATION.MZONE, sequence: 2 }],
    }) as Uint8Array;
    expect(Array.from(place)).toEqual([0, LOCATION.MZONE, 2]);

    const sum = encodePlayerResponse({ kind: 'select_sum', indices: [1] }) as Uint8Array;
    const sumReader = new BinaryReader(sum);
    expect([sumReader.readInt32(), sumReader.readInt32(), sumReader.readInt32()]).toEqual([
      0, 1, 1,
    ]);

    const unselectCancel = encodePlayerResponse({
      kind: 'select_unselect_card',
      index: null,
    }) as Uint8Array;
    expect(new BinaryReader(unselectCancel).readInt32()).toBe(-1);

    const unselectPick = encodePlayerResponse({
      kind: 'select_unselect_card',
      index: 3,
    }) as Uint8Array;
    const unselectReader = new BinaryReader(unselectPick);
    expect([
      unselectReader.readInt32(),
      unselectReader.readInt32(),
      unselectReader.readInt32(),
    ]).toEqual([0, 1, 3]);
  });
});
