import {
  computeCombinedProbability,
  createMulberry32,
  DEFAULT_MONTE_CARLO_ITERATIONS,
  normalizeSeed,
  simulateBatchHands,
  type BatchSimulationResult,
  type CombinedProbabilityResult,
  type ProbabilityGroup,
} from '@ygo-gaia/deck-core';

import type { ProbabilityWorkerRequest, ProbabilityWorkerResponse } from './probability.worker.js';

export interface ProbabilityClient {
  runCombined: (params: {
    mainDeck: ReadonlyArray<number>;
    groups: ReadonlyArray<ProbabilityGroup>;
    drawCount: number;
    seed?: number;
    iterations?: number;
  }) => void;
  runBatch: (params: {
    mainDeck: ReadonlyArray<number>;
    groups: ReadonlyArray<ProbabilityGroup>;
    drawCount: number;
    seed?: number;
    iterations: number;
  }) => void;
  dispose: () => void;
}

export interface CreateProbabilityClientOptions {
  onProgress?: (progress: number) => void;
  onCombinedResult?: (result: CombinedProbabilityResult) => void;
  onBatchResult?: (result: BatchSimulationResult) => void;
  onError?: (message: string) => void;
}

/**
 * Creates a client for running heavy Monte Carlo and batch hand simulations in a
 * Web Worker, with automatic request cancellation and synchronous fallback in non-Worker envs.
 */
export function createProbabilityClient(
  options: CreateProbabilityClientOptions,
): ProbabilityClient {
  let latestRequestId = 0;
  let worker: Worker | null = null;

  if (typeof Worker !== 'undefined') {
    worker = new Worker(new URL('./probability.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<ProbabilityWorkerResponse>) => {
      const msg = event.data;
      if (msg.requestId !== latestRequestId) {
        return;
      }
      if (msg.type === 'progress') {
        options.onProgress?.(msg.progress);
      } else if (msg.type === 'combined-result') {
        options.onCombinedResult?.(msg.result);
      } else if (msg.type === 'batch-result') {
        options.onBatchResult?.(msg.result);
      } else {
        options.onError?.(msg.message);
      }
    };
  }

  return {
    runCombined({
      mainDeck,
      groups,
      drawCount,
      seed = 1,
      iterations = DEFAULT_MONTE_CARLO_ITERATIONS,
    }) {
      latestRequestId += 1;
      const requestId = latestRequestId;
      if (worker !== null) {
        const payload: ProbabilityWorkerRequest = {
          type: 'combined',
          requestId,
          mainDeck: [...mainDeck],
          groups: groups.map((g) => ({ ...g, cardIds: [...g.cardIds] })),
          drawCount,
          seed,
          iterations,
        };
        worker.postMessage(payload);
        return;
      }

      const result = computeCombinedProbability(mainDeck, groups, drawCount, {
        seed,
        iterations,
        onProgress: (p) => {
          if (requestId === latestRequestId) {
            options.onProgress?.(p);
          }
        },
      });
      if (requestId === latestRequestId) {
        options.onCombinedResult?.(result);
      }
    },

    runBatch({ mainDeck, groups, drawCount, seed = 1, iterations }) {
      latestRequestId += 1;
      const requestId = latestRequestId;
      if (worker !== null) {
        const payload: ProbabilityWorkerRequest = {
          type: 'batch',
          requestId,
          mainDeck: [...mainDeck],
          groups: groups.map((g) => ({ ...g, cardIds: [...g.cardIds] })),
          drawCount,
          seed,
          iterations,
        };
        worker.postMessage(payload);
        return;
      }

      const prng = createMulberry32(normalizeSeed(seed));
      const result = simulateBatchHands(mainDeck, groups, drawCount, iterations, prng, (p) => {
        if (requestId === latestRequestId) {
          options.onProgress?.(p);
        }
      });
      if (requestId === latestRequestId) {
        options.onBatchResult?.(result);
      }
    },

    dispose() {
      if (worker !== null) {
        worker.terminate();
        worker = null;
      }
    },
  };
}
