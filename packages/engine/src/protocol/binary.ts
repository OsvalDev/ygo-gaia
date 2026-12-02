/** Bounds-checked little-endian binary reader/writer for ocgcore protocol buffers. */

export class BinaryReader {
  private readonly view: DataView;
  private readonly bytes: Uint8Array;
  private offset = 0;

  constructor(buffer: Uint8Array) {
    this.bytes = buffer;
    this.view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }

  get remaining(): number {
    return this.bytes.byteLength - this.offset;
  }

  get position(): number {
    return this.offset;
  }

  private ensure(byteCount: number): void {
    if (this.offset + byteCount > this.bytes.byteLength) {
      throw new RangeError(
        `BinaryReader out of bounds: need ${String(byteCount)} bytes at offset ${String(this.offset)}, remaining ${String(this.remaining)}`,
      );
    }
  }

  readUint8(): number {
    this.ensure(1);
    const val = this.view.getUint8(this.offset);
    this.offset += 1;
    return val;
  }

  readInt8(): number {
    this.ensure(1);
    const val = this.view.getInt8(this.offset);
    this.offset += 1;
    return val;
  }

  readUint16(): number {
    this.ensure(2);
    const val = this.view.getUint16(this.offset, true);
    this.offset += 2;
    return val;
  }

  readUint32(): number {
    this.ensure(4);
    const val = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return val;
  }

  readInt32(): number {
    this.ensure(4);
    const val = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return val;
  }

  readUint64AsNumber(): number {
    this.ensure(8);
    const low = this.view.getUint32(this.offset, true);
    const high = this.view.getUint32(this.offset + 4, true);
    this.offset += 8;
    return high * 0x1_0000_0000 + low;
  }

  readBytes(length: number): Uint8Array {
    this.ensure(length);
    const slice = this.bytes.slice(this.offset, this.offset + length);
    this.offset += length;
    return slice;
  }
}

export class BinaryWriter {
  private buffer: Uint8Array;
  private view: DataView;
  private length = 0;

  constructor(initialCapacity = 128) {
    this.buffer = new Uint8Array(initialCapacity);
    this.view = new DataView(this.buffer.buffer);
  }

  private ensureCapacity(extra: number): void {
    if (this.length + extra <= this.buffer.byteLength) {
      return;
    }
    let nextCap = this.buffer.byteLength * 2;
    while (nextCap < this.length + extra) {
      nextCap *= 2;
    }
    const next = new Uint8Array(nextCap);
    next.set(this.buffer.subarray(0, this.length));
    this.buffer = next;
    this.view = new DataView(this.buffer.buffer);
  }

  writeUint8(value: number): this {
    this.ensureCapacity(1);
    this.view.setUint8(this.length, value);
    this.length += 1;
    return this;
  }

  writeInt8(value: number): this {
    this.ensureCapacity(1);
    this.view.setInt8(this.length, value);
    this.length += 1;
    return this;
  }

  writeUint16(value: number): this {
    this.ensureCapacity(2);
    this.view.setUint16(this.length, value, true);
    this.length += 2;
    return this;
  }

  writeInt16(value: number): this {
    this.ensureCapacity(2);
    this.view.setInt16(this.length, value, true);
    this.length += 2;
    return this;
  }

  writeUint32(value: number): this {
    this.ensureCapacity(4);
    this.view.setUint32(this.length, value, true);
    this.length += 4;
    return this;
  }

  writeInt32(value: number): this {
    this.ensureCapacity(4);
    this.view.setInt32(this.length, value, true);
    this.length += 4;
    return this;
  }

  writeUint64(value: number): this {
    this.ensureCapacity(8);
    const low = value >>> 0;
    const high = Math.floor(value / 0x1_0000_0000) >>> 0;
    this.view.setUint32(this.length, low, true);
    this.view.setUint32(this.length + 4, high, true);
    this.length += 8;
    return this;
  }

  writeBytes(bytes: Uint8Array): this {
    this.ensureCapacity(bytes.byteLength);
    this.buffer.set(bytes, this.length);
    this.length += bytes.byteLength;
    return this;
  }

  toUint8Array(): Uint8Array {
    return this.buffer.slice(0, this.length);
  }
}
