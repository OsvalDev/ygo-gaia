import { atLeast, choose, logChoose } from './hypergeometric.js';
import { createMulberry32, normalizeSeed, type Prng } from './prng.js';

export const MAX_EXACT_GROUPS = 6;
export const MAX_EXACT_DP_STATES = 50_000;
export const DEFAULT_MONTE_CARLO_ITERATIONS = 100_000;

export interface ProbabilityGroup {
  id: string;
  name: string;
  minCount: number;
  cardIds: number[];
}

export interface GroupProbability {
  groupId: string;
  name: string;
  matchingCardsInDeck: number;
  minCount: number;
  probability: number;
}

export interface CombinedProbabilityResult {
  mode: 'exact' | 'monte-carlo';
  isApproximate: boolean;
  iterations?: number;
  dpStates?: number;
  combinedProbability: number;
  perGroup: GroupProbability[];
}

export interface HistogramBucket {
  value: number;
  count: number;
  frequency: number;
}

export interface BatchSimulationResult {
  iterations: number;
  successCount: number;
  successRate: number;
  histogram: HistogramBucket[];
}

export interface ComputeProbabilityOptions {
  seed?: number;
  iterations?: number;
  onProgress?: (progress: number) => void;
}

function readAt(arr: ArrayLike<number>, idx: number, fallback = 0): number {
  return arr[idx] ?? fallback;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

/** Estimates the number of DP states `(drawCount + 1) * prod(min(minCount, drawCount) + 1)`. */
export function estimateDpStateCount(
  groups: ReadonlyArray<ProbabilityGroup>,
  drawCount: number,
): number {
  if (drawCount <= 0 || groups.length === 0) {
    return 1;
  }
  let states = drawCount + 1;
  for (const group of groups) {
    const cap = Math.max(0, Math.min(Math.trunc(group.minCount), drawCount));
    states *= cap + 1;
  }
  return states;
}

interface DisjointBucket {
  mask: number;
  count: number;
}

function buildCardMasks(
  mainDeck: ReadonlyArray<number>,
  groups: ReadonlyArray<ProbabilityGroup>,
): { cardMasks: Uint32Array; groupCounts: number[] } {
  const groupSets = groups.map((g) => new Set(g.cardIds));
  const groupCounts = new Array<number>(groups.length).fill(0);
  const cardMasks = new Uint32Array(mainDeck.length);

  for (let i = 0; i < mainDeck.length; i += 1) {
    const cardId = readAt(mainDeck, i);
    let mask = 0;
    for (let g = 0; g < groupSets.length; g += 1) {
      const set = groupSets[g];
      if (set !== undefined && set.has(cardId)) {
        mask |= 1 << g;
        groupCounts[g] = readAt(groupCounts, g) + 1;
      }
    }
    cardMasks[i] = mask;
  }

  return { cardMasks, groupCounts };
}

function buildDisjointBuckets(cardMasks: Uint32Array): DisjointBucket[] {
  const countsByMask = new Map<number, number>();
  for (const mask of cardMasks) {
    countsByMask.set(mask, (countsByMask.get(mask) ?? 0) + 1);
  }
  const buckets: DisjointBucket[] = [];
  for (const [mask, count] of countsByMask.entries()) {
    buckets.push({ mask, count });
  }
  return buckets;
}

function runExactDp(
  mainDeckSize: number,
  buckets: ReadonlyArray<DisjointBucket>,
  caps: ReadonlyArray<number>,
  drawCount: number,
): number {
  const groupCount = caps.length;
  const bases = caps.map((c) => c + 1);
  const strides = new Array<number>(groupCount).fill(1);
  let stateSpace = 1;
  for (let g = 0; g < groupCount; g += 1) {
    strides[g] = stateSpace;
    stateSpace *= readAt(bases, g, 1);
  }

  const totalSize = (drawCount + 1) * stateSpace;
  let curr = new Float64Array(totalSize);
  let next = new Float64Array(totalSize);
  curr[0] = 1;

  const digits = new Int32Array(groupCount);

  for (const bucket of buckets) {
    next.fill(0);
    const bucketCount = bucket.count;
    const mask = bucket.mask;

    // Precompute choose(bucketCount, t) for t = 0..min(bucketCount, drawCount)
    const maxT = Math.min(bucketCount, drawCount);
    const waysTable = new Float64Array(maxT + 1);
    for (let t = 0; t <= maxT; t += 1) {
      waysTable[t] = choose(bucketCount, t);
    }

    for (let drawn = 0; drawn <= drawCount; drawn += 1) {
      const rowOffset = drawn * stateSpace;
      const remainingDraws = drawCount - drawn;
      const tLimit = Math.min(maxT, remainingDraws);

      for (let state = 0; state < stateSpace; state += 1) {
        const ways = readAt(curr, rowOffset + state);
        if (ways === 0) {
          continue;
        }

        // Decode mixed-radix digits once per reachable state
        let rem = state;
        for (let g = 0; g < groupCount; g += 1) {
          const base = readAt(bases, g, 1);
          digits[g] = rem % base;
          rem = Math.floor(rem / base);
        }

        for (let t = 0; t <= tLimit; t += 1) {
          const cWays = readAt(waysTable, t);
          if (cWays === 0) {
            continue;
          }
          let nextState = state;
          if (mask !== 0 && t > 0) {
            nextState = 0;
            for (let g = 0; g < groupCount; g += 1) {
              const currentDigit = readAt(digits, g);
              const cap = readAt(caps, g);
              const updatedDigit =
                (mask & (1 << g)) !== 0 ? Math.min(cap, currentDigit + t) : currentDigit;
              nextState += updatedDigit * readAt(strides, g, 1);
            }
          }
          const destIdx = (drawn + t) * stateSpace + nextState;
          next[destIdx] = readAt(next, destIdx) + ways * cWays;
        }
      }
    }

    const tmp = curr;
    curr = next;
    next = tmp;
  }

  const favorableWays = readAt(curr, drawCount * stateSpace + (stateSpace - 1));
  const totalWays = Math.exp(logChoose(mainDeckSize, drawCount));
  return clamp01(favorableWays / totalWays);
}

function runMonteCarloCombined(
  cardMasks: Uint32Array,
  minCounts: ReadonlyArray<number>,
  drawCount: number,
  iterations: number,
  prng: Prng,
  onProgress?: (progress: number) => void,
): number {
  const deckSize = cardMasks.length;
  const effectiveDraw = Math.min(drawCount, deckSize);
  const work = new Uint32Array(cardMasks);
  const groupCount = minCounts.length;
  const counts = new Int32Array(groupCount);
  const progressStep = Math.max(1, Math.floor(iterations / 20));
  let hits = 0;

  for (let iter = 0; iter < iterations; iter += 1) {
    counts.fill(0);

    for (let i = 0; i < effectiveDraw; i += 1) {
      const j = i + Math.floor(prng.next() * (deckSize - i));
      const picked = readAt(work, j);
      work[j] = readAt(work, i);
      work[i] = picked;

      if (picked !== 0) {
        for (let g = 0; g < groupCount; g += 1) {
          if ((picked & (1 << g)) !== 0) {
            counts[g] = readAt(counts, g) + 1;
          }
        }
      }
    }

    let allMet = true;
    for (let g = 0; g < groupCount; g += 1) {
      if (readAt(counts, g) < readAt(minCounts, g)) {
        allMet = false;
        break;
      }
    }
    if (allMet) {
      hits += 1;
    }

    if (onProgress !== undefined && ((iter + 1) % progressStep === 0 || iter + 1 === iterations)) {
      onProgress((iter + 1) / iterations);
    }
  }

  return iterations > 0 ? clamp01(hits / iterations) : 0;
}

/**
 * Computes per-group and combined probabilities for overlapping groups.
 * Uses exact disjoint-subset DP up to 6 groups and 50,000 DP states, and
 * automatically falls back to seeded Monte Carlo (100k iterations) above that.
 */
export function computeCombinedProbability(
  mainDeck: ReadonlyArray<number>,
  groups: ReadonlyArray<ProbabilityGroup>,
  drawCount: number,
  options: ComputeProbabilityOptions = {},
): CombinedProbabilityResult {
  const N = mainDeck.length;
  const n = Math.max(0, Math.min(Math.trunc(drawCount), N));

  if (groups.length === 0) {
    return {
      mode: 'exact',
      isApproximate: false,
      dpStates: 1,
      combinedProbability: 1,
      perGroup: [],
    };
  }

  const activeGroups = groups.slice(0, 31);
  const { cardMasks, groupCounts } = buildCardMasks(mainDeck, activeGroups);

  const perGroup: GroupProbability[] = activeGroups.map((group, idx) => {
    const K = groupCounts[idx] ?? 0;
    const minCount = Math.max(0, Math.trunc(group.minCount));
    return {
      groupId: group.id,
      name: group.name,
      matchingCardsInDeck: K,
      minCount,
      probability: atLeast(N, K, n, minCount),
    };
  });

  // Short-circuit impossible requirements exactly
  for (const item of perGroup) {
    if (item.minCount > Math.min(item.matchingCardsInDeck, n)) {
      return {
        mode: 'exact',
        isApproximate: false,
        dpStates: 1,
        combinedProbability: 0,
        perGroup,
      };
    }
  }

  // Short-circuit trivial requirements (all minCount === 0)
  if (perGroup.every((item) => item.minCount <= 0)) {
    return {
      mode: 'exact',
      isApproximate: false,
      dpStates: 1,
      combinedProbability: 1,
      perGroup,
    };
  }

  const dpStates = estimateDpStateCount(activeGroups, n);
  if (groups.length <= MAX_EXACT_GROUPS && dpStates <= MAX_EXACT_DP_STATES) {
    const buckets = buildDisjointBuckets(cardMasks);
    const caps = perGroup.map((item) => Math.min(item.minCount, n));
    const combinedProbability = runExactDp(N, buckets, caps, n);
    return {
      mode: 'exact',
      isApproximate: false,
      dpStates,
      combinedProbability,
      perGroup,
    };
  }

  const iterations = Math.max(1, Math.trunc(options.iterations ?? DEFAULT_MONTE_CARLO_ITERATIONS));
  const prng = createMulberry32(normalizeSeed(options.seed ?? 1));
  const minCounts = perGroup.map((item) => item.minCount);
  const combinedProbability = runMonteCarloCombined(
    cardMasks,
    minCounts,
    n,
    iterations,
    prng,
    options.onProgress,
  );

  return {
    mode: 'monte-carlo',
    isApproximate: true,
    iterations,
    combinedProbability,
    perGroup,
  };
}

/**
 * Simulates `iterations` opening hands and returns a histogram of how many groups
 * were satisfied per hand (`0..groups.length`).
 */
export function simulateBatchHands(
  mainDeck: ReadonlyArray<number>,
  groups: ReadonlyArray<ProbabilityGroup>,
  drawCount: number,
  iterations: number,
  prng: Prng,
  onProgress?: (progress: number) => void,
): BatchSimulationResult {
  const safeIterations = Math.max(1, Math.trunc(iterations));
  const activeGroups = groups.slice(0, 31);
  const { cardMasks } = buildCardMasks(mainDeck, activeGroups);
  const deckSize = cardMasks.length;
  const effectiveDraw = Math.max(0, Math.min(Math.trunc(drawCount), deckSize));
  const work = new Uint32Array(cardMasks);
  const groupCount = activeGroups.length;
  const minCounts = activeGroups.map((g) => Math.max(0, Math.trunc(g.minCount)));
  const counts = new Int32Array(groupCount);
  const bucketCounts = new Int32Array(groupCount + 1);
  const progressStep = Math.max(1, Math.floor(safeIterations / 20));
  let successCount = 0;

  for (let iter = 0; iter < safeIterations; iter += 1) {
    counts.fill(0);

    for (let i = 0; i < effectiveDraw; i += 1) {
      const j = i + Math.floor(prng.next() * (deckSize - i));
      const picked = readAt(work, j);
      work[j] = readAt(work, i);
      work[i] = picked;

      if (picked !== 0) {
        for (let g = 0; g < groupCount; g += 1) {
          if ((picked & (1 << g)) !== 0) {
            counts[g] = readAt(counts, g) + 1;
          }
        }
      }
    }

    let satisfiedGroups = 0;
    for (let g = 0; g < groupCount; g += 1) {
      if (readAt(counts, g) >= readAt(minCounts, g)) {
        satisfiedGroups += 1;
      }
    }

    bucketCounts[satisfiedGroups] = readAt(bucketCounts, satisfiedGroups) + 1;
    if (satisfiedGroups === groupCount) {
      successCount += 1;
    }

    if (
      onProgress !== undefined &&
      ((iter + 1) % progressStep === 0 || iter + 1 === safeIterations)
    ) {
      onProgress((iter + 1) / safeIterations);
    }
  }

  const histogram: HistogramBucket[] = Array.from({ length: groupCount + 1 }, (_, value) => {
    const count = bucketCounts[value] ?? 0;
    return {
      value,
      count,
      frequency: count / safeIterations,
    };
  });

  return {
    iterations: safeIterations,
    successCount,
    successRate: successCount / safeIterations,
    histogram,
  };
}
