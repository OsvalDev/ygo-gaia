import { describe, expect, it } from 'vitest';

import { BinaryReader, BinaryWriter } from './binary.js';

describe('BinaryReader & BinaryWriter', () => {
  it('round-trips little-endian integers and byte slices', () => {
    const writer = new BinaryWriter(4);
    writer
      .writeUint8(0xab)
      .writeUint16(0x1234)
      .writeUint32(0xdeadbeef)
      .writeInt32(-42)
      .writeUint64(0x1_0000_0042)
      .writeBytes(new Uint8Array([9, 8, 7]));

    const bytes = writer.toUint8Array();
    const reader = new BinaryReader(bytes);

    expect(reader.position).toBe(0);
    expect(reader.remaining).toBe(bytes.byteLength);
    expect(reader.readUint8()).toBe(0xab);
    expect(reader.readUint16()).toBe(0x1234);
    expect(reader.readUint32()).toBe(0xdeadbeef);
    expect(reader.readInt32()).toBe(-42);
    expect(reader.readUint64AsNumber()).toBe(0x1_0000_0042);
    expect(Array.from(reader.readBytes(3))).toEqual([9, 8, 7]);
    expect(reader.remaining).toBe(0);
  });

  it('reads signed int8 and throws RangeError on out-of-bounds reads', () => {
    const reader = new BinaryReader(new Uint8Array([0xff]));
    expect(reader.readInt8()).toBe(-1);
    expect(() => reader.readUint8()).toThrow(RangeError);
    expect(() => reader.readUint16()).toThrow(RangeError);
    expect(() => reader.readUint32()).toThrow(RangeError);
    expect(() => reader.readInt32()).toThrow(RangeError);
    expect(() => reader.readBytes(1)).toThrow(RangeError);
  });
});
