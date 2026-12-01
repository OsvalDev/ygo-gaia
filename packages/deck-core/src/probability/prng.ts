export interface Prng {
  next: () => number;
}

const DEFAULT_SEED = 0x9e3779b9;

/** Normalizes an optional numeric or string seed into an unsigned 32-bit integer. */
export function normalizeSeed(seed?: number | string): number {
  if (typeof seed === 'number') {
    if (!Number.isFinite(seed)) {
      return DEFAULT_SEED;
    }
    return Math.trunc(seed) >>> 0;
  }

  if (typeof seed === 'string') {
    const trimmed = seed.trim();
    if (trimmed.length === 0) {
      return DEFAULT_SEED;
    }
    if (/^\d+$/u.test(trimmed)) {
      const parsed = Number(trimmed);
      if (Number.isSafeInteger(parsed)) {
        return parsed >>> 0;
      }
    }
    let hash = 0x811c9dc5;
    for (let i = 0; i < trimmed.length; i += 1) {
      hash ^= trimmed.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  }

  return (Date.now() ^ DEFAULT_SEED) >>> 0;
}

/** Creates a deterministic Mulberry32 PRNG yielding numbers in [0, 1). */
export function createMulberry32(seed: number): Prng {
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}
