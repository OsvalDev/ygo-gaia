import type { DeckLists } from '../deck.js';
import { err, ok, type Result } from '../result.js';

import {
  isValidPasscode,
  MAX_CARDS_PER_ZONE,
  MAX_DECK_INPUT_BYTES,
  utf8ByteLength,
  type CodecError,
} from './common.js';

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
  BASE64_LOOKUP[BASE64_ALPHABET.charCodeAt(i)] = i;
}

function encodeBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = hasB2 ? (bytes[i + 2] ?? 0) : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_ALPHABET.charAt((triple >> 18) & 0x3f);
    out += BASE64_ALPHABET.charAt((triple >> 12) & 0x3f);
    out += hasB1 ? BASE64_ALPHABET.charAt((triple >> 6) & 0x3f) : '=';
    out += hasB2 ? BASE64_ALPHABET.charAt(triple & 0x3f) : '=';
  }
  return out;
}

function decodeBase64Strict(input: string): Uint8Array | null {
  if (input.length === 0) {
    return new Uint8Array(0);
  }
  if (input.length % 4 !== 0) {
    return null;
  }

  let padding = 0;
  if (input.endsWith('==')) {
    padding = 2;
  } else if (input.endsWith('=')) {
    padding = 1;
  }

  const outLength = (input.length / 4) * 3 - padding;
  const bytes = new Uint8Array(outLength);
  let byteIndex = 0;

  for (let i = 0; i < input.length; i += 4) {
    const c0 = input.charCodeAt(i);
    const c1 = input.charCodeAt(i + 1);
    const c2 = input.charCodeAt(i + 2);
    const c3 = input.charCodeAt(i + 3);

    const v0 = c0 < 128 ? (BASE64_LOOKUP[c0] ?? -1) : -1;
    const v1 = c1 < 128 ? (BASE64_LOOKUP[c1] ?? -1) : -1;
    if (v0 < 0 || v1 < 0) {
      return null;
    }

    const isLastBlock = i + 4 === input.length;
    const isPad2 = isLastBlock && c2 === 61;
    const isPad3 = isLastBlock && c3 === 61;

    if (isPad2 && !isPad3) {
      return null;
    }

    const v2 = isPad2 ? 0 : c2 < 128 ? (BASE64_LOOKUP[c2] ?? -1) : -1;
    const v3 = isPad3 ? 0 : c3 < 128 ? (BASE64_LOOKUP[c3] ?? -1) : -1;
    if (v2 < 0 || v3 < 0) {
      return null;
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    bytes[byteIndex] = (triple >> 16) & 0xff;
    byteIndex += 1;
    if (!isPad2) {
      bytes[byteIndex] = (triple >> 8) & 0xff;
      byteIndex += 1;
    }
    if (!isPad3) {
      bytes[byteIndex] = triple & 0xff;
      byteIndex += 1;
    }
  }

  return bytes;
}

function encodeZoneBase64(passcodes: ReadonlyArray<number>): string {
  const bytes = new Uint8Array(passcodes.length * 4);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < passcodes.length; i += 1) {
    const code = passcodes[i] ?? 0;
    view.setUint32(i * 4, code >>> 0, true);
  }
  return encodeBase64(bytes);
}

function decodeZoneBase64(segment: string): Result<number[], CodecError> {
  const bytes = decodeBase64Strict(segment);
  if (bytes === null) {
    return err({ code: 'invalid-base64', messageKey: 'codec.invalidBase64' });
  }
  if (bytes.byteLength % 4 !== 0) {
    return err({ code: 'invalid-base64', messageKey: 'codec.invalidBase64' });
  }
  const count = bytes.byteLength / 4;
  if (count > MAX_CARDS_PER_ZONE) {
    return err({ code: 'zone-limit-exceeded', messageKey: 'codec.zoneLimitExceeded' });
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const result: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const passcode = view.getUint32(i * 4, true);
    if (!isValidPasscode(passcode)) {
      return err({ code: 'invalid-passcode', messageKey: 'codec.invalidPasscode' });
    }
    result.push(passcode);
  }
  return ok(result);
}

export function parseYdke(raw: string): Result<DeckLists, CodecError> {
  if (utf8ByteLength(raw) > MAX_DECK_INPUT_BYTES) {
    return err({ code: 'input-too-large', messageKey: 'codec.inputTooLarge' });
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith('ydke://')) {
    return err({ code: 'invalid-syntax', messageKey: 'codec.invalidYdkePrefix' });
  }

  const payload = trimmed.slice('ydke://'.length);
  const parts = payload.split('!');
  if (parts.length !== 4 || parts[3] !== '') {
    return err({ code: 'invalid-syntax', messageKey: 'codec.invalidYdkeFormat' });
  }

  const mainRes = decodeZoneBase64(parts[0] ?? '');
  if (!mainRes.ok) return mainRes;
  const extraRes = decodeZoneBase64(parts[1] ?? '');
  if (!extraRes.ok) return extraRes;
  const sideRes = decodeZoneBase64(parts[2] ?? '');
  if (!sideRes.ok) return sideRes;

  return ok({
    main: mainRes.value,
    extra: extraRes.value,
    side: sideRes.value,
  });
}

export function serializeYdke(deck: DeckLists): string {
  return `ydke://${encodeZoneBase64(deck.main)}!${encodeZoneBase64(deck.extra)}!${encodeZoneBase64(deck.side)}!`;
}
