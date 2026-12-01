import { describe, expect, it } from 'vitest';

import { createMulberry32, normalizeSeed } from './prng.js';

describe('prng', () => {
  it('produces identical sequences for identical seeds (AC-1.2)', () => {
    const a = createMulberry32(12345);
    const b = createMulberry32(12345);

    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());

    expect(seqA).toEqual(seqB);
    for (const val of seqA) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('produces distinct sequences for different seeds', () => {
    const a = createMulberry32(1);
    const b = createMulberry32(2);

    expect(a.next()).not.toBe(b.next());
  });

  it('normalizes numeric, string, empty, and non-finite seeds', () => {
    expect(normalizeSeed(42)).toBe(42);
    expect(normalizeSeed(-1)).toBe(0xffffffff);
    expect(normalizeSeed('42')).toBe(42);
    expect(normalizeSeed('blue-eyes')).toBe(normalizeSeed('blue-eyes'));
    expect(normalizeSeed('blue-eyes')).not.toBe(normalizeSeed('dark-magician'));
    expect(normalizeSeed('')).toBe(normalizeSeed('   '));
    expect(normalizeSeed(Number.NaN)).toBe(normalizeSeed(''));
    expect(typeof normalizeSeed()).toBe('number');
  });
});
