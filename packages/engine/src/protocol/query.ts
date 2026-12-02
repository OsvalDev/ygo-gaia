import { QUERY } from './constants.js';

export interface QueriedFieldCardStats {
  sequence: number;
  code?: number;
  level?: number;
  rank?: number;
  atk?: number;
  def?: number;
}

/**
 * Parses the binary buffer returned by `OCG_DuelQueryLocation` (`edo9300/ygopro-core`).
 * Layout:
 *   uint32 totalLen
 *   For each zone slot:
 *     uint16 entryLen (0 => empty slot)
 *     If non-zero, sequence of TLV entries until tag === QUERY.END:
 *       uint16 entryLen (including the 4-byte tag)
 *       uint32 tag
 *       <payload of entryLen - 4 bytes>
 */
export function parseLocationQuery(buf: Uint8Array): QueriedFieldCardStats[] {
  if (buf.byteLength < 4) {
    return [];
  }

  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const totalLen = view.getUint32(0, true);
  const end = Math.min(buf.byteLength, 4 + totalLen);
  let offset = 4;
  let sequence = 0;
  const results: QueriedFieldCardStats[] = [];

  while (offset + 2 <= end) {
    const firstLen = view.getUint16(offset, true);
    if (firstLen === 0) {
      offset += 2;
      sequence += 1;
      continue;
    }

    const stats: QueriedFieldCardStats = { sequence };
    while (offset + 2 <= end) {
      const entryLen = view.getUint16(offset, true);
      offset += 2;
      if (entryLen < 4 || offset + entryLen > end) {
        offset = end;
        break;
      }
      const tag = view.getUint32(offset, true);
      if (tag === QUERY.END) {
        offset += entryLen;
        break;
      }
      if (tag === QUERY.CODE && entryLen >= 8) {
        stats.code = view.getUint32(offset + 4, true);
      } else if (tag === QUERY.LEVEL && entryLen >= 8) {
        stats.level = view.getUint32(offset + 4, true);
      } else if (tag === QUERY.RANK && entryLen >= 8) {
        stats.rank = view.getUint32(offset + 4, true);
      } else if (tag === QUERY.ATTACK && entryLen >= 8) {
        stats.atk = view.getInt32(offset + 4, true);
      } else if (tag === QUERY.DEFENSE && entryLen >= 8) {
        stats.def = view.getInt32(offset + 4, true);
      }
      offset += entryLen;
    }

    results.push(stats);
    sequence += 1;
  }

  return results;
}
