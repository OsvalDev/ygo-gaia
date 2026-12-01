const LOG_FACTORIAL_CACHE: number[] = [0, 0];

function ensureLogFactorial(n: number): number {
  const intN = Math.trunc(n);
  if (intN < 0) {
    return 0;
  }
  while (LOG_FACTORIAL_CACHE.length <= intN) {
    const idx = LOG_FACTORIAL_CACHE.length;
    const prev = LOG_FACTORIAL_CACHE[idx - 1] ?? 0;
    LOG_FACTORIAL_CACHE.push(prev + Math.log(idx));
  }
  return LOG_FACTORIAL_CACHE[intN] ?? 0;
}

export function logChoose(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n || n < 0) {
    return Number.NEGATIVE_INFINITY;
  }
  return ensureLogFactorial(n) - ensureLogFactorial(k) - ensureLogFactorial(n - k);
}

export function choose(n: number, k: number): number {
  const lc = logChoose(n, k);
  if (!Number.isFinite(lc)) {
    return 0;
  }
  return Math.round(Math.exp(lc));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

/**
 * Exact hypergeometric probability P(X = k) of drawing `k` successes in `n` draws
 * without replacement from a population of size `N` containing `K` successes.
 */
export function hypergeometric(N: number, K: number, n: number, k: number): number {
  if (
    !Number.isInteger(N) ||
    !Number.isInteger(K) ||
    !Number.isInteger(n) ||
    !Number.isInteger(k) ||
    N < 0 ||
    K < 0 ||
    n < 0 ||
    k < 0
  ) {
    return 0;
  }
  if (n > N || K > N || k > K || k > n || n - k > N - K) {
    return 0;
  }
  if (N === 0) {
    return 1;
  }
  const logP = logChoose(K, k) + logChoose(N - K, n - k) - logChoose(N, n);
  return clamp01(Math.exp(logP));
}

/**
 * Exact cumulative hypergeometric probability P(X >= k) of drawing at least `k`
 * successes in `n` draws without replacement from a population of size `N` with `K` successes.
 */
export function atLeast(N: number, K: number, n: number, k: number): number {
  if (
    !Number.isInteger(N) ||
    !Number.isInteger(K) ||
    !Number.isInteger(n) ||
    !Number.isInteger(k)
  ) {
    return 0;
  }
  if (k <= 0) {
    return 1;
  }
  if (N <= 0 || K <= 0 || n <= 0 || k > Math.min(K, n)) {
    return 0;
  }

  const maxK = Math.min(K, n);
  if (k <= maxK - k + 1) {
    let lowerSum = 0;
    for (let i = 0; i < k; i += 1) {
      lowerSum += hypergeometric(N, K, n, i);
    }
    return clamp01(1 - lowerSum);
  }

  let upperSum = 0;
  for (let i = k; i <= maxK; i += 1) {
    upperSum += hypergeometric(N, K, n, i);
  }
  return clamp01(upperSum);
}
