import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  computeCombinedProbability,
  DEFAULT_MONTE_CARLO_ITERATIONS,
  estimateDpStateCount,
  simulateBatchHands,
  type ProbabilityGroup,
} from './groups.js';
import { createMulberry32 } from './prng.js';

function bruteForceCombined(
  mainDeck: ReadonlyArray<number>,
  groups: ReadonlyArray<ProbabilityGroup>,
  drawCount: number,
): number {
  const n = mainDeck.length;
  const sets = groups.map((g) => new Set(g.cardIds));
  let total = 0;
  let hits = 0;

  function dfs(idx: number, picked: number[]): void {
    if (picked.length === drawCount) {
      total += 1;
      const ok = groups.every((g, gIdx) => {
        const set = sets[gIdx];
        if (set === undefined) {
          return false;
        }
        let count = 0;
        for (const id of picked) {
          if (set.has(id)) {
            count += 1;
          }
        }
        return count >= g.minCount;
      });
      if (ok) {
        hits += 1;
      }
      return;
    }
    if (idx >= n || picked.length + (n - idx) < drawCount) {
      return;
    }
    picked.push(mainDeck[idx] ?? 0);
    dfs(idx + 1, picked);
    picked.pop();
    dfs(idx + 1, picked);
  }

  dfs(0, []);
  return total > 0 ? hits / total : 0;
}

describe('overlapping groups & simulation', () => {
  it('matches brute-force exact probability on overlapping groups (AC-4.1)', () => {
    // Cards 1 and 2 belong to both groups (overlapping!)
    const mainDeck = [1, 1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10];
    const groups: ProbabilityGroup[] = [
      { id: 'starters', name: 'Starters', minCount: 1, cardIds: [1, 2, 3] },
      { id: 'extenders', name: 'Extenders', minCount: 2, cardIds: [1, 2, 4, 5] },
    ];

    const expected = bruteForceCombined(mainDeck, groups, 5);
    const result = computeCombinedProbability(mainDeck, groups, 5);

    expect(result.mode).toBe('exact');
    expect(result.isApproximate).toBe(false);
    expect(Math.abs(result.combinedProbability - expected)).toBeLessThan(1e-9);
    expect(result.perGroup).toHaveLength(2);
  });

  it('completes exact DP in under 50 ms for 60 cards and 6 overlapping groups (NFR-001)', () => {
    const mainDeck = Array.from({ length: 60 }, (_, i) => 1000 + (i % 20));
    const groups: ProbabilityGroup[] = Array.from({ length: 6 }, (_, g) => ({
      id: `g-${String(g)}`,
      name: `Group ${String(g)}`,
      minCount: 1,
      cardIds: [1000 + g, 1001 + g, 1002 + g, 1003 + g],
    }));

    const start = performance.now();
    const result = computeCombinedProbability(mainDeck, groups, 5);
    const elapsed = performance.now() - start;

    expect(result.mode).toBe('exact');
    expect(result.isApproximate).toBe(false);
    expect(elapsed).toBeLessThan(50);
  });

  it('switches automatically to Monte Carlo above 6 groups or > 50,000 DP states (FR-005)', () => {
    const mainDeck = Array.from({ length: 40 }, (_, i) => 2000 + i);
    const sevenGroups: ProbabilityGroup[] = Array.from({ length: 7 }, (_, g) => ({
      id: `g-${String(g)}`,
      name: `Group ${String(g)}`,
      minCount: 1,
      cardIds: [2000 + g, 2001 + g, 2010 + g],
    }));

    const progressUpdates: number[] = [];
    const result = computeCombinedProbability(mainDeck, sevenGroups, 5, {
      seed: 42,
      iterations: 2000,
      onProgress: (p) => {
        progressUpdates.push(p);
      },
    });

    expect(result.mode).toBe('monte-carlo');
    expect(result.isApproximate).toBe(true);
    expect(result.iterations).toBe(2000);
    expect(progressUpdates.at(-1)).toBe(1);
    expect(DEFAULT_MONTE_CARLO_ITERATIONS).toBe(100_000);

    // Also verify DP state threshold > 50,000 triggers Monte Carlo
    const highMinGroups: ProbabilityGroup[] = Array.from({ length: 6 }, (_, g) => ({
      id: `h-${String(g)}`,
      name: `High ${String(g)}`,
      minCount: 5,
      cardIds: Array.from({ length: 10 }, (__, k) => 2000 + g * 3 + k),
    }));
    expect(estimateDpStateCount(highMinGroups, 6)).toBeGreaterThan(50_000);
    const highResult = computeCombinedProbability(mainDeck, highMinGroups, 6, {
      seed: 9,
      iterations: 500,
    });
    expect(highResult.mode).toBe('monte-carlo');
    expect(highResult.isApproximate).toBe(true);
  });

  it('handles empty groups, empty deck, impossible constraints, and all-zero minCounts', () => {
    const deck = [1, 2, 3, 4, 5, 6];
    expect(computeCombinedProbability(deck, [], 5).combinedProbability).toBe(1);
    expect(estimateDpStateCount([], 5)).toBe(1);
    expect(estimateDpStateCount([{ id: 'a', name: 'A', minCount: 1, cardIds: [1] }], 0)).toBe(1);
    expect(
      computeCombinedProbability([], [{ id: 'a', name: 'A', minCount: 1, cardIds: [1] }], 5)
        .combinedProbability,
    ).toBe(0);

    const impossible: ProbabilityGroup[] = [
      { id: 'imp', name: 'Impossible', minCount: 3, cardIds: [1, 2] },
    ];
    expect(computeCombinedProbability(deck, impossible, 5).combinedProbability).toBe(0);

    const trivial: ProbabilityGroup[] = [{ id: 'triv', name: 'Zero', minCount: 0, cardIds: [1] }];
    expect(computeCombinedProbability(deck, trivial, 5).combinedProbability).toBe(1);
  });

  it('runs batch hand simulation and returns a valid histogram (FR-006)', () => {
    const deck = [1, 1, 1, 2, 2, 2, ...Array.from({ length: 34 }, (_, i) => 100 + i)];
    const groups: ProbabilityGroup[] = [
      { id: 'a', name: 'A', minCount: 1, cardIds: [1] },
      { id: 'b', name: 'B', minCount: 1, cardIds: [2] },
    ];
    const prng = createMulberry32(77);
    const progressValues: number[] = [];
    const batch = simulateBatchHands(deck, groups, 5, 500, prng, (p) => {
      progressValues.push(p);
    });

    expect(progressValues.at(-1)).toBe(1);

    expect(batch.iterations).toBe(500);
    expect(batch.histogram).toHaveLength(3);
    const sumCounts = batch.histogram.reduce((acc, b) => acc + b.count, 0);
    const sumFreq = batch.histogram.reduce((acc, b) => acc + b.frequency, 0);
    expect(sumCounts).toBe(500);
    expect(sumFreq).toBeCloseTo(1, 9);
    expect(batch.successRate).toBeCloseTo(batch.successCount / 500, 9);
  });

  it('satisfies combined <= min(perGroup) and [0, 1] bounds (NFR-002)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 20 }),
        fc.integer({ min: 1, max: 3 }),
        (deckSize, groupCount) => {
          const deck = Array.from({ length: deckSize }, (_, i) => i + 1);
          const groups: ProbabilityGroup[] = Array.from({ length: groupCount }, (_, g) => ({
            id: `g${String(g)}`,
            name: `G${String(g)}`,
            minCount: 1,
            cardIds: deck.slice(g, g + 5),
          }));

          const res = computeCombinedProbability(deck, groups, 5);
          expect(res.combinedProbability).toBeGreaterThanOrEqual(0);
          expect(res.combinedProbability).toBeLessThanOrEqual(1);
          for (const g of res.perGroup) {
            expect(res.combinedProbability).toBeLessThanOrEqual(g.probability + 1e-9);
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});
