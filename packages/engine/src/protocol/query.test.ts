import { describe, expect, it } from 'vitest';

import { BinaryWriter } from './binary.js';
import { QUERY } from './constants.js';
import { parseLocationQuery } from './query.js';

function buildQueryBuffer(writeSlots: (w: BinaryWriter) => void): Uint8Array {
  const body = new BinaryWriter();
  writeSlots(body);
  const bodyBytes = body.toUint8Array();

  const out = new BinaryWriter(4 + bodyBytes.byteLength);
  out.writeUint32(bodyBytes.byteLength);
  out.writeBytes(bodyBytes);
  return out.toUint8Array();
}

function writeUint32Tag(w: BinaryWriter, tag: number, value: number): void {
  w.writeUint16(8);
  w.writeUint32(tag);
  w.writeUint32(value);
}

function writeInt32Tag(w: BinaryWriter, tag: number, value: number): void {
  w.writeUint16(8);
  w.writeUint32(tag);
  w.writeInt32(value);
}

describe('parseLocationQuery', () => {
  it('returns empty array for short or empty buffers', () => {
    expect(parseLocationQuery(new Uint8Array(0))).toEqual([]);
    expect(parseLocationQuery(new Uint8Array(3))).toEqual([]);
  });

  it('parses empty slots, populated slots, unknown tags, and negative ATK/DEF', () => {
    const buf = buildQueryBuffer((w) => {
      // Slot 0: empty
      w.writeUint16(0);

      // Slot 1: Level 5, ATK 1500, DEF -1, plus an unhandled uint8 tag (QUERY_IS_PUBLIC = 0x100000)
      writeUint32Tag(w, QUERY.CODE, 9396662);
      writeUint32Tag(w, QUERY.LEVEL, 5);
      writeUint32Tag(w, QUERY.RANK, 0);
      writeInt32Tag(w, QUERY.ATTACK, 1500);
      writeInt32Tag(w, QUERY.DEFENSE, -1);
      // Unhandled 5-byte TLV (1 byte payload)
      w.writeUint16(5);
      w.writeUint32(0x100000);
      w.writeUint8(1);
      // QUERY_END
      w.writeUint16(4);
      w.writeUint32(QUERY.END);

      // Slot 2: empty
      w.writeUint16(0);
    });

    expect(parseLocationQuery(buf)).toEqual([
      {
        sequence: 1,
        code: 9396662,
        level: 5,
        rank: 0,
        atk: 1500,
        def: -1,
      },
    ]);
  });

  it('handles truncated slot entries gracefully', () => {
    const buf = buildQueryBuffer((w) => {
      w.writeUint16(20); // claims 20 bytes, but nothing follows
    });
    expect(parseLocationQuery(buf)).toEqual([{ sequence: 0 }]);
  });
});
