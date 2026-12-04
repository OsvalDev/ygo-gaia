import { BinaryReader } from './binary.js';
import { MSG } from './constants.js';
import type {
  BattleAttackCandidate,
  CardCandidate,
  CardLocationRef,
  ChainCandidate,
  CounterCardCandidate,
  EngineMessage,
  IdleActivateCandidate,
  IdleCardCandidate,
  SortCardCandidate,
  SumCandidate,
  TributeCandidate,
} from './types.js';

function readLocationRef(r: BinaryReader): CardLocationRef {
  return {
    controller: r.readUint8(),
    location: r.readUint8(),
    sequence: r.readUint32(),
    position: r.readUint32(),
  };
}

function readIdleCandidates(r: BinaryReader, sequenceBytes: 1 | 4 = 4): IdleCardCandidate[] {
  const count = r.readUint32();
  const list: IdleCardCandidate[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      code: r.readUint32(),
      controller: r.readUint8(),
      location: r.readUint8(),
      sequence: sequenceBytes === 4 ? r.readUint32() : r.readUint8(),
    });
  }
  return list;
}

function readActivateCandidates(r: BinaryReader): IdleActivateCandidate[] {
  const count = r.readUint32();
  const list: IdleActivateCandidate[] = [];
  for (let i = 0; i < count; i += 1) {
    const code = r.readUint32();
    const controller = r.readUint8();
    const location = r.readUint8();
    const sequence = r.readUint32();
    const descriptionId = r.readUint64AsNumber();
    r.readUint8(); // clientMode
    list.push({
      code,
      controller,
      location,
      sequence,
      descriptionId,
    });
  }
  return list;
}

function readCardCandidates(r: BinaryReader): CardCandidate[] {
  const count = r.readUint32();
  const list: CardCandidate[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      code: r.readUint32(),
      controller: r.readUint8(),
      location: r.readUint8(),
      sequence: r.readUint32(),
      subSequence: r.readUint32(),
    });
  }
  return list;
}

function readSumCandidates(r: BinaryReader): SumCandidate[] {
  const count = r.readUint32();
  const list: SumCandidate[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      code: r.readUint32(),
      controller: r.readUint8(),
      location: r.readUint8(),
      sequence: r.readUint32(),
      subSequence: r.readUint32(),
      value: r.readUint32(),
    });
  }
  return list;
}

function parseSingleMessage(msgId: number, r: BinaryReader, rawLength: number): EngineMessage {
  switch (msgId) {
    case MSG.START: {
      const playerType = r.readUint8();
      const lp0 = r.readInt32();
      const lp1 = r.readInt32();
      const deck0 = r.readUint16();
      const extra0 = r.readUint16();
      const deck1 = r.readUint16();
      const extra1 = r.readUint16();
      return {
        type: 'start',
        playerType,
        lp: [lp0, lp1],
        deckCount: [deck0, deck1],
        extraCount: [extra0, extra1],
      };
    }
    case MSG.WIN: {
      const player = r.readUint8();
      const reason = r.readUint8();
      return { type: 'win', player, reason };
    }
    case MSG.NEW_TURN:
      return { type: 'new_turn', player: r.readUint8() };
    case MSG.NEW_PHASE:
      return { type: 'new_phase', phase: r.readUint16() };
    case MSG.DRAW: {
      const player = r.readUint8();
      const count = r.readUint32();
      const cards: number[] = [];
      for (let i = 0; i < count; i += 1) {
        cards.push(r.readUint32());
        r.readUint32(); // position
      }
      return { type: 'draw', player, cards };
    }
    case MSG.SHUFFLE_HAND: {
      const player = r.readUint8();
      const count = r.readUint32();
      const cards: number[] = [];
      for (let i = 0; i < count; i += 1) {
        cards.push(r.readUint32());
      }
      return { type: 'shuffle_hand', player, cards };
    }
    case MSG.MOVE: {
      const code = r.readUint32();
      const from = readLocationRef(r);
      const to = readLocationRef(r);
      const reason = r.readUint32();
      return { type: 'move', code, from, to, reason };
    }
    case MSG.POS_CHANGE:
      return {
        type: 'pos_change',
        code: r.readUint32(),
        controller: r.readUint8(),
        location: r.readUint8(),
        sequence: r.readUint8(),
        prevPosition: r.readUint8(),
        newPosition: r.readUint8(),
      };
    case MSG.SET:
      return { type: 'set', code: r.readUint32(), location: readLocationRef(r) };
    case MSG.SUMMONING:
      return { type: 'summoning', code: r.readUint32(), location: readLocationRef(r) };
    case MSG.SPSUMMONING:
      return { type: 'spsummoning', code: r.readUint32(), location: readLocationRef(r) };
    case MSG.CHAINING:
      return {
        type: 'chaining',
        code: r.readUint32(),
        location: readLocationRef(r),
        triggeringController: r.readUint8(),
        triggeringLocation: r.readUint8(),
        triggeringSequence: r.readUint32(),
        descriptionId: r.readUint64AsNumber(),
        chainCount: r.readUint32(),
      };
    case MSG.CHAIN_SOLVING:
      return { type: 'chain_solving', chainCount: r.readUint8() };
    case MSG.CHAIN_SOLVED:
      return { type: 'chain_solved', chainCount: r.readUint8() };
    case MSG.CHAIN_END:
      return { type: 'chain_end' };
    case MSG.DAMAGE:
      return { type: 'damage', player: r.readUint8(), amount: r.readInt32() };
    case MSG.RECOVER:
      return { type: 'recover', player: r.readUint8(), amount: r.readInt32() };
    case MSG.PAY_LPCOST:
      return { type: 'pay_lpcost', player: r.readUint8(), amount: r.readUint32() };
    case MSG.LPUPDATE:
      return { type: 'lp_update', player: r.readUint8(), lp: r.readUint32() };
    case MSG.SELECT_IDLECMD: {
      const player = r.readUint8();
      const summonable = readIdleCandidates(r, 4);
      const specialSummonable = readIdleCandidates(r, 4);
      const repositionable = readIdleCandidates(r, 1);
      const monsterSettable = readIdleCandidates(r, 4);
      const spellSettable = readIdleCandidates(r, 4);
      const activatable = readActivateCandidates(r);
      const canBattlePhase = r.readUint8() !== 0;
      const canEndPhase = r.readUint8() !== 0;
      const canShuffleHand = r.readUint8() !== 0;
      return {
        type: 'prompt',
        prompt: {
          kind: 'idle',
          player,
          actions: {
            summonable,
            specialSummonable,
            repositionable,
            monsterSettable,
            spellSettable,
            activatable,
            canBattlePhase,
            canEndPhase,
            canShuffleHand,
          },
        },
      };
    }
    case MSG.SELECT_BATTLECMD: {
      const player = r.readUint8();
      const activatable = readActivateCandidates(r);
      const attackCount = r.readUint32();
      const attackable: BattleAttackCandidate[] = [];
      for (let i = 0; i < attackCount; i += 1) {
        attackable.push({
          code: r.readUint32(),
          controller: r.readUint8(),
          location: r.readUint8(),
          sequence: r.readUint8(),
          directAttack: r.readUint8() !== 0,
        });
      }
      const canMainPhase2 = r.readUint8() !== 0;
      const canEndPhase = r.readUint8() !== 0;
      return {
        type: 'prompt',
        prompt: {
          kind: 'battle',
          player,
          actions: {
            activatable,
            attackable,
            canMainPhase2,
            canEndPhase,
          },
        },
      };
    }
    case MSG.SELECT_CHAIN: {
      const player = r.readUint8();
      const specCount = r.readUint8();
      const forced = r.readUint8() !== 0;
      r.readUint32(); // hint0
      r.readUint32(); // hint1
      const count = r.readUint32();
      const chains: ChainCandidate[] = [];
      for (let i = 0; i < count; i += 1) {
        const code = r.readUint32();
        const loc = readLocationRef(r);
        const descriptionId = r.readUint64AsNumber();
        const effectType = r.readUint8();
        chains.push({
          effectType,
          code,
          controller: loc.controller,
          location: loc.location,
          sequence: loc.sequence,
          subSequence: 0,
          descriptionId,
        });
      }
      return {
        type: 'prompt',
        prompt: { kind: 'chain', player, specCount, forced, chains },
      };
    }
    case MSG.SELECT_CARD: {
      const player = r.readUint8();
      const cancelable = r.readUint8() !== 0;
      const min = r.readUint32();
      const max = r.readUint32();
      const candidates = readCardCandidates(r);
      return {
        type: 'prompt',
        prompt: { kind: 'select_card', player, cancelable, min, max, candidates },
      };
    }
    case MSG.SELECT_TRIBUTE: {
      const player = r.readUint8();
      const cancelable = r.readUint8() !== 0;
      const min = r.readUint32();
      const max = r.readUint32();
      const count = r.readUint32();
      const candidates: TributeCandidate[] = [];
      for (let i = 0; i < count; i += 1) {
        candidates.push({
          code: r.readUint32(),
          controller: r.readUint8(),
          location: r.readUint8(),
          sequence: r.readUint32(),
          releaseParam: r.readUint8(),
        });
      }
      return {
        type: 'prompt',
        prompt: { kind: 'select_tribute', player, cancelable, min, max, candidates },
      };
    }
    case MSG.SELECT_PLACE:
    case MSG.SELECT_DISFIELD: {
      const player = r.readUint8();
      const count = r.readUint8();
      const fieldMask = r.readUint32();
      return {
        type: 'prompt',
        prompt: {
          kind: 'select_place',
          player,
          count,
          fieldMask,
          isDisfield: msgId === MSG.SELECT_DISFIELD,
        },
      };
    }
    case MSG.SELECT_POSITION:
      return {
        type: 'prompt',
        prompt: {
          kind: 'select_position',
          player: r.readUint8(),
          code: r.readUint32(),
          positionsMask: r.readUint8(),
        },
      };
    case MSG.SELECT_OPTION: {
      const player = r.readUint8();
      const count = r.readUint8();
      const options: number[] = [];
      for (let i = 0; i < count; i += 1) {
        options.push(r.readUint64AsNumber());
      }
      return { type: 'prompt', prompt: { kind: 'select_option', player, options } };
    }
    case MSG.SELECT_YESNO:
      return {
        type: 'prompt',
        prompt: {
          kind: 'select_yesno',
          player: r.readUint8(),
          descriptionId: r.readUint64AsNumber(),
        },
      };
    case MSG.SELECT_EFFECTYN:
      return {
        type: 'prompt',
        prompt: {
          kind: 'select_effectyn',
          player: r.readUint8(),
          code: r.readUint32(),
          location: readLocationRef(r),
          descriptionId: r.readUint64AsNumber(),
        },
      };
    case MSG.SELECT_SUM: {
      const player = r.readUint8();
      const selectMax = r.readUint8() !== 0;
      const targetSum = r.readUint32();
      const min = r.readUint32();
      const max = r.readUint32();
      const mustSelect = readSumCandidates(r);
      const candidates = readSumCandidates(r);
      return {
        type: 'prompt',
        prompt: {
          kind: 'select_sum',
          player,
          selectMax,
          targetSum,
          min,
          max,
          mustSelect,
          candidates,
        },
      };
    }
    case MSG.SELECT_UNSELECT_CARD: {
      const player = r.readUint8();
      const finishable = r.readUint8() !== 0;
      const cancelable = r.readUint8() !== 0;
      const min = r.readUint32();
      const max = r.readUint32();
      const selectable = readCardCandidates(r);
      const unselectable = readCardCandidates(r);
      return {
        type: 'prompt',
        prompt: {
          kind: 'select_unselect_card',
          player,
          finishable,
          cancelable,
          min,
          max,
          selectable,
          unselectable,
        },
      };
    }
    case MSG.SORT_CARD:
    case MSG.SORT_CHAIN: {
      const player = r.readUint8();
      const count = r.readUint32();
      const cards: SortCardCandidate[] = [];
      for (let i = 0; i < count; i += 1) {
        cards.push({
          code: r.readUint32(),
          controller: r.readUint8(),
          location: r.readUint32(),
          sequence: r.readUint32(),
        });
      }
      return {
        type: 'prompt',
        prompt: {
          kind: 'sort_card',
          player,
          isChain: msgId === MSG.SORT_CHAIN,
          cards,
        },
      };
    }
    case MSG.SELECT_COUNTER: {
      const player = r.readUint8();
      const counterType = r.readUint16();
      const count = r.readUint16();
      const cardCount = r.readUint32();
      const cards: CounterCardCandidate[] = [];
      for (let i = 0; i < cardCount; i += 1) {
        cards.push({
          code: r.readUint32(),
          controller: r.readUint8(),
          location: r.readUint8(),
          sequence: r.readUint8(),
          available: r.readUint16(),
        });
      }
      return {
        type: 'prompt',
        prompt: { kind: 'select_counter', player, counterType, count, cards },
      };
    }
    case MSG.ANNOUNCE_RACE: {
      const player = r.readUint8();
      const count = r.readUint8();
      const availableMask = r.readUint64AsNumber();
      return {
        type: 'prompt',
        prompt: { kind: 'announce_race', player, count, availableMask },
      };
    }
    case MSG.ANNOUNCE_ATTRIB: {
      const player = r.readUint8();
      const count = r.readUint8();
      const availableMask = r.readUint32();
      return {
        type: 'prompt',
        prompt: { kind: 'announce_attrib', player, count, availableMask },
      };
    }
    case MSG.ANNOUNCE_NUMBER: {
      const player = r.readUint8();
      const count = r.readUint8();
      const options: number[] = [];
      for (let i = 0; i < count; i += 1) {
        options.push(r.readUint64AsNumber());
      }
      return {
        type: 'prompt',
        prompt: { kind: 'announce_number', player, options },
      };
    }
    case MSG.ANNOUNCE_CARD: {
      const player = r.readUint8();
      const count = r.readUint8();
      const opcodes: number[] = [];
      for (let i = 0; i < count; i += 1) {
        opcodes.push(r.readUint64AsNumber());
      }
      return {
        type: 'prompt',
        prompt: { kind: 'announce_card', player, opcodes },
      };
    }
    default:
      return { type: 'unknown', msgId, rawLength };
  }
}

/**
 * Parses a length-prefixed ocgcore message buffer:
 * `[uint32 byteLength][uint8 msgId][body...]` repeated.
 */
export function parseEngineMessages(payload: Uint8Array): EngineMessage[] {
  const reader = new BinaryReader(payload);
  const messages: EngineMessage[] = [];

  while (reader.remaining > 0) {
    const frameLength = reader.readUint32();
    if (frameLength < 1) {
      throw new RangeError(`Invalid ocgcore frame length: ${String(frameLength)}`);
    }
    const frameBytes = reader.readBytes(frameLength);
    const frameReader = new BinaryReader(frameBytes);
    const msgId = frameReader.readUint8();
    messages.push(parseSingleMessage(msgId, frameReader, frameLength - 1));
  }

  return messages;
}
