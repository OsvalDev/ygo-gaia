import { describe, expect, it } from 'vitest';

import { BinaryWriter } from './binary.js';
import { LOCATION, MSG, PHASE, POS } from './constants.js';
import { parseEngineMessages } from './parser.js';

function frame(msgId: number, buildBody: (w: BinaryWriter) => void): Uint8Array {
  const body = new BinaryWriter();
  body.writeUint8(msgId);
  buildBody(body);
  const bodyBytes = body.toUint8Array();

  const framed = new BinaryWriter();
  framed.writeUint32(bodyBytes.byteLength);
  framed.writeBytes(bodyBytes);
  return framed.toUint8Array();
}

function concatFrames(...frames: Uint8Array[]): Uint8Array {
  const total = frames.reduce((acc, f) => acc + f.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const f of frames) {
    out.set(f, offset);
    offset += f.byteLength;
  }
  return out;
}

describe('parseEngineMessages', () => {
  it('parses lifecycle, board update, chain, and LP messages', () => {
    const buffer = concatFrames(
      frame(MSG.START, (w) => {
        w.writeUint8(0)
          .writeInt32(8000)
          .writeInt32(8000)
          .writeUint16(40)
          .writeUint16(15)
          .writeUint16(40)
          .writeUint16(0);
      }),
      frame(MSG.NEW_TURN, (w) => w.writeUint8(0)),
      frame(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.MAIN1)),
      frame(MSG.DRAW, (w) =>
        w
          .writeUint8(0)
          .writeUint32(2)
          .writeUint32(89631139)
          .writeUint32(POS.FACEUP_ATTACK)
          .writeUint32(55144522)
          .writeUint32(POS.FACEUP_ATTACK),
      ),
      frame(MSG.MOVE, (w) => {
        w.writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.HAND)
          .writeUint32(0)
          .writeUint32(POS.FACEUP_ATTACK)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint32(2)
          .writeUint32(POS.FACEUP_ATTACK)
          .writeUint32(1);
      }),
      frame(MSG.POS_CHANGE, (w) => {
        w.writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint8(2)
          .writeUint8(POS.FACEUP_ATTACK)
          .writeUint8(POS.FACEUP_DEFENSE);
      }),
      frame(MSG.SET, (w) => {
        w.writeUint32(55144522)
          .writeUint8(0)
          .writeUint8(LOCATION.SZONE)
          .writeUint32(0)
          .writeUint32(POS.FACEDOWN_DEFENSE);
      }),
      frame(MSG.SUMMONING, (w) => {
        w.writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint32(2)
          .writeUint32(POS.FACEUP_ATTACK);
      }),
      frame(MSG.SPSUMMONING, (w) => {
        w.writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint32(1)
          .writeUint32(POS.FACEUP_ATTACK);
      }),
      frame(MSG.CHAINING, (w) => {
        w.writeUint32(55144522)
          .writeUint8(0)
          .writeUint8(LOCATION.SZONE)
          .writeUint32(0)
          .writeUint32(POS.FACEUP_ATTACK)
          .writeUint8(0)
          .writeUint8(LOCATION.SZONE)
          .writeUint32(0)
          .writeUint64(0)
          .writeUint32(1);
      }),
      frame(MSG.CHAIN_SOLVING, (w) => w.writeUint8(1)),
      frame(MSG.CHAIN_SOLVED, (w) => w.writeUint8(1)),
      frame(MSG.CHAIN_END, () => undefined),
      frame(MSG.DAMAGE, (w) => w.writeUint8(1).writeInt32(3000)),
      frame(MSG.RECOVER, (w) => w.writeUint8(0).writeInt32(500)),
      frame(MSG.WIN, (w) => w.writeUint8(0).writeUint8(1)),
      frame(250, (w) => w.writeUint8(1).writeUint8(2)),
    );

    const parsed = parseEngineMessages(buffer);
    expect(parsed.map((m) => m.type)).toEqual([
      'start',
      'new_turn',
      'new_phase',
      'draw',
      'move',
      'pos_change',
      'set',
      'summoning',
      'spsummoning',
      'chaining',
      'chain_solving',
      'chain_solved',
      'chain_end',
      'damage',
      'recover',
      'win',
      'unknown',
    ]);
  });

  it('parses all interactive player prompts', () => {
    const buffer = concatFrames(
      frame(MSG.SELECT_IDLECMD, (w) => {
        w.writeUint8(0);
        w.writeUint32(1)
          .writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.HAND)
          .writeUint32(0); // summonable
        w.writeUint32(0); // spsummon
        w.writeUint32(1)
          .writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint8(0); // repos
        w.writeUint32(0); // mset
        w.writeUint32(0); // sset
        w.writeUint32(1)
          .writeUint32(55144522)
          .writeUint8(0)
          .writeUint8(LOCATION.HAND)
          .writeUint32(1)
          .writeUint64(10)
          .writeUint8(0); // activate
        w.writeUint8(1).writeUint8(1).writeUint8(0);
      }),
      frame(MSG.SELECT_BATTLECMD, (w) => {
        w.writeUint8(0);
        w.writeUint32(0); // activate
        w.writeUint32(1)
          .writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint8(0)
          .writeUint8(1);
        w.writeUint8(1).writeUint8(1);
      }),
      frame(MSG.SELECT_CHAIN, (w) => {
        w.writeUint8(0).writeUint8(0).writeUint8(0).writeUint32(0).writeUint32(0).writeUint32(1);
        w.writeUint32(55144522)
          .writeUint8(0)
          .writeUint8(LOCATION.SZONE)
          .writeUint32(0)
          .writeUint32(POS.FACEUP_ATTACK)
          .writeUint64(0)
          .writeUint8(0);
      }),
      frame(MSG.SELECT_CARD, (w) => {
        w.writeUint8(0).writeUint8(1).writeUint32(1).writeUint32(1);
        w.writeUint32(1)
          .writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.DECK)
          .writeUint32(0)
          .writeUint32(0);
      }),
      frame(MSG.SELECT_TRIBUTE, (w) => {
        w.writeUint8(0).writeUint8(0).writeUint32(1).writeUint32(2);
        w.writeUint32(1)
          .writeUint32(100)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint32(0)
          .writeUint8(1);
      }),
      frame(MSG.SELECT_PLACE, (w) => w.writeUint8(0).writeUint8(1).writeUint32(0x1f)),
      frame(MSG.SELECT_DISFIELD, (w) => w.writeUint8(0).writeUint8(1).writeUint32(0x1f)),
      frame(MSG.SELECT_POSITION, (w) => w.writeUint8(0).writeUint32(89631139).writeUint8(0x05)),
      frame(MSG.SELECT_OPTION, (w) =>
        w.writeUint8(0).writeUint8(2).writeUint32(10).writeUint32(0).writeUint32(20).writeUint32(0),
      ),
      frame(MSG.SELECT_YESNO, (w) => w.writeUint8(0).writeUint64(123)),
      frame(MSG.SELECT_EFFECTYN, (w) => {
        w.writeUint8(0)
          .writeUint32(55144522)
          .writeUint8(0)
          .writeUint8(LOCATION.SZONE)
          .writeUint32(0)
          .writeUint32(1)
          .writeUint64(99);
      }),
      frame(MSG.SELECT_SUM, (w) => {
        w.writeUint8(0).writeUint8(1).writeUint32(8).writeUint32(1).writeUint32(2);
        w.writeUint32(0); // must
        w.writeUint32(1)
          .writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.HAND)
          .writeUint32(0)
          .writeUint32(0)
          .writeUint32(8);
      }),
      frame(MSG.SELECT_UNSELECT_CARD, (w) => {
        w.writeUint8(0).writeUint8(1).writeUint8(1).writeUint32(1).writeUint32(2);
        w.writeUint32(1)
          .writeUint32(89631139)
          .writeUint8(0)
          .writeUint8(LOCATION.HAND)
          .writeUint32(0)
          .writeUint32(0);
        w.writeUint32(0);
      }),
      frame(MSG.SORT_CARD, (w) => {
        w.writeUint8(0)
          .writeUint32(1)
          .writeUint32(55144522)
          .writeUint8(0)
          .writeUint32(LOCATION.DECK)
          .writeUint32(0);
      }),
      frame(MSG.SELECT_COUNTER, (w) => {
        w.writeUint8(0)
          .writeUint16(1)
          .writeUint16(1)
          .writeUint32(1)
          .writeUint32(55144522)
          .writeUint8(0)
          .writeUint8(LOCATION.SZONE)
          .writeUint8(0)
          .writeUint16(2);
      }),
      frame(MSG.ANNOUNCE_RACE, (w) => w.writeUint8(0).writeUint8(1).writeUint64(0x1f)),
      frame(MSG.ANNOUNCE_ATTRIB, (w) => w.writeUint8(0).writeUint8(1).writeUint32(0x3f)),
      frame(MSG.ANNOUNCE_NUMBER, (w) =>
        w.writeUint8(0).writeUint8(2).writeUint64(3).writeUint64(4),
      ),
      frame(MSG.ANNOUNCE_CARD, (w) => w.writeUint8(0).writeUint8(1).writeUint64(0)),
    );

    const parsed = parseEngineMessages(buffer);
    const promptKinds = parsed.map((m) => (m.type === 'prompt' ? m.prompt.kind : m.type));
    expect(promptKinds).toEqual([
      'idle',
      'battle',
      'chain',
      'select_card',
      'select_tribute',
      'select_place',
      'select_place',
      'select_position',
      'select_option',
      'select_yesno',
      'select_effectyn',
      'select_sum',
      'select_unselect_card',
      'sort_card',
      'select_counter',
      'announce_race',
      'announce_attrib',
      'announce_number',
      'announce_card',
    ]);
  });

  it('rejects invalid zero-length frames', () => {
    const bad = new BinaryWriter().writeUint32(0).toUint8Array();
    expect(() => parseEngineMessages(bad)).toThrow(RangeError);
  });

  it('parses MSG_SHUFFLE_HAND with player and reordered card codes', () => {
    const buffer = frame(MSG.SHUFFLE_HAND, (w) =>
      w.writeUint8(0).writeUint32(3).writeUint32(101).writeUint32(202).writeUint32(303),
    );
    const parsed = parseEngineMessages(buffer);
    expect(parsed).toEqual([{ type: 'shuffle_hand', player: 0, cards: [101, 202, 303] }]);
  });
});
