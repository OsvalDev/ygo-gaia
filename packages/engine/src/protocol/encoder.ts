import { BinaryWriter } from './binary.js';
import { BATTLE_RESPONSE, IDLE_RESPONSE } from './constants.js';
import type { PlayerResponseChoice } from './types.js';

function packIndexResponse(subType: number, index: number): number {
  return subType | (index << 16);
}

function encodeSelectedIndices(indices: number[] | null): Uint8Array {
  const writer = new BinaryWriter(indices === null ? 4 : 8 + indices.length * 4);
  if (indices === null) {
    writer.writeInt32(-1);
    return writer.toUint8Array();
  }
  writer.writeInt32(0); // edo9300/ygopro-core v11: type 0 = index list
  writer.writeInt32(indices.length);
  for (const idx of indices) {
    writer.writeInt32(idx);
  }
  return writer.toUint8Array();
}

/**
 * Encodes a typed player choice into an ocgcore integer (`set_responsei`)
 * or byte buffer (`set_responseb`).
 */
export function encodePlayerResponse(choice: PlayerResponseChoice): number | Uint8Array {
  switch (choice.kind) {
    case 'idle': {
      switch (choice.action) {
        case 'summon':
          return packIndexResponse(IDLE_RESPONSE.SUMMON, choice.index);
        case 'spsummon':
          return packIndexResponse(IDLE_RESPONSE.SPSUMMON, choice.index);
        case 'reposition':
          return packIndexResponse(IDLE_RESPONSE.REPOSITION, choice.index);
        case 'mset':
          return packIndexResponse(IDLE_RESPONSE.MSET, choice.index);
        case 'sset':
          return packIndexResponse(IDLE_RESPONSE.SSET, choice.index);
        case 'activate':
          return packIndexResponse(IDLE_RESPONSE.ACTIVATE, choice.index);
        case 'to_bp':
          return IDLE_RESPONSE.TO_BP;
        case 'to_ep':
          return IDLE_RESPONSE.TO_EP;
        case 'shuffle_hand':
          return IDLE_RESPONSE.SHUFFLE_HAND;
      }
      break;
    }
    case 'battle': {
      switch (choice.action) {
        case 'activate':
          return packIndexResponse(BATTLE_RESPONSE.ACTIVATE, choice.index);
        case 'attack':
          return packIndexResponse(BATTLE_RESPONSE.ATTACK, choice.index);
        case 'to_mp2':
          return BATTLE_RESPONSE.TO_MP2;
        case 'to_ep':
          return BATTLE_RESPONSE.TO_EP;
      }
      break;
    }
    case 'chain':
      return choice.index === null ? -1 : choice.index;
    case 'select_card':
    case 'select_tribute':
      return encodeSelectedIndices(choice.indices);
    case 'select_place': {
      const writer = new BinaryWriter(choice.places.length * 3 + 1);
      for (const place of choice.places) {
        writer.writeUint8(place.player);
        writer.writeUint8(place.location);
        writer.writeUint8(place.sequence);
      }
      return writer.toUint8Array();
    }
    case 'select_position':
      return choice.position;
    case 'select_option':
      return choice.index;
    case 'select_yesno':
    case 'select_effectyn':
      return choice.yes ? 1 : 0;
    case 'select_sum':
      return encodeSelectedIndices(choice.indices);
    case 'select_unselect_card': {
      const writer = new BinaryWriter(choice.index === null ? 4 : 8);
      if (choice.index === null) {
        writer.writeInt32(-1);
      } else {
        writer.writeInt32(1);
        writer.writeInt32(choice.index);
      }
      return writer.toUint8Array();
    }
    case 'sort_card': {
      const writer = new BinaryWriter(choice.order === null ? 1 : choice.order.length);
      if (choice.order === null) {
        writer.writeInt8(-1);
      } else {
        for (const idx of choice.order) {
          writer.writeInt8(idx);
        }
      }
      return writer.toUint8Array();
    }
    case 'select_counter': {
      const writer = new BinaryWriter(choice.counts.length * 2);
      for (const c of choice.counts) {
        writer.writeInt16(c);
      }
      return writer.toUint8Array();
    }
    case 'announce_race': {
      const writer = new BinaryWriter(8);
      const lo = choice.raceMask >>> 0;
      const hi = Math.floor(choice.raceMask / 0x1_0000_0000) >>> 0;
      writer.writeUint32(lo);
      writer.writeUint32(hi);
      return writer.toUint8Array();
    }
    case 'announce_attrib':
      return choice.attribMask;
    case 'announce_number':
      return choice.index;
    case 'announce_card':
      return choice.code;
  }
}
