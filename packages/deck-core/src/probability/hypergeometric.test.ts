import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { atLeast, choose, hypergeometric } from './hypergeometric.js';

describe('hypergeometric math', () => {
  it('computes atLeast(40, 3, 5, 1) = 1 - C(37,5)/C(40,5) within 1e-9 (AC-3.1)', () => {
    const expected = 1 - 435897 / 658008;
    const actual = atLeast(40, 3, 5, 1);

    expect(Math.abs(actual - expected)).toBeLessThan(1e-9);
    expect(actual).toBeCloseTo(0.33755061, 6);
  });

  it('handles K=0, k > min(K, n), and k <= 0 cleanly without errors (AC-3.2)', () => {
    expect(atLeast(40, 0, 5, 1)).toBe(0);
    expect(atLeast(40, 3, 5, 4)).toBe(0);
    expect(atLeast(40, 10, 5, 6)).toBe(0);
    expect(atLeast(40, 0, 5, 0)).toBe(1);
    expect(atLeast(40, 3, 5, 0)).toBe(1);
    expect(atLeast(40, 3, 5, -2)).toBe(1);

    expect(hypergeometric(40, 0, 5, 1)).toBe(0);
    expect(hypergeometric(40, 0, 5, 0)).toBe(1);
    expect(hypergeometric(0, 0, 0, 0)).toBe(1);
    expect(hypergeometric(40, 3, 5, 4)).toBe(0);
    expect(hypergeometric(-1, 3, 5, 1)).toBe(0);
    expect(atLeast(40.5, 3, 5, 1)).toBe(0);
    expect(atLeast(40, 35, 5, 4)).toBeCloseTo(
      hypergeometric(40, 35, 5, 4) + hypergeometric(40, 35, 5, 5),
      9,
    );
    expect(choose(40, 5)).toBe(658008);
    expect(choose(-1, 0)).toBe(0);
  });

  it('satisfies probability axioms and monotonicity (NFR-002)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }).chain((N) =>
          fc.record({
            N: fc.constant(N),
            K: fc.integer({ min: 0, max: N }),
            n: fc.integer({ min: 0, max: N }),
          }),
        ),
        ({ N, K, n }) => {
          const maxK = Math.min(K, n);
          let total = 0;
          for (let k = 0; k <= maxK; k += 1) {
            const p = hypergeometric(N, K, n, k);
            expect(p).toBeGreaterThanOrEqual(0);
            expect(p).toBeLessThanOrEqual(1);
            total += p;
          }
          expect(Math.abs(total - 1)).toBeLessThan(1e-9);

          if (K < N) {
            for (let k = 1; k <= n; k += 1) {
              const p1 = atLeast(N, K, n, k);
              const p2 = atLeast(N, K + 1, n, k);
              expect(p1).toBeGreaterThanOrEqual(0);
              expect(p1).toBeLessThanOrEqual(1);
              expect(p2 + 1e-12).toBeGreaterThanOrEqual(p1);
            }
          }
        },
      ),
      { numRuns: 150 },
    );
  });
});
