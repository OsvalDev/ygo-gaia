import {
  computeCombinedProbability,
  createMulberry32,
  normalizeSeed,
  simulateBatchHands,
  type BatchSimulationResult,
  type CombinedProbabilityResult,
  type ProbabilityGroup,
} from '@ygo-gaia/deck-core';

export type ProbabilityWorkerRequest =
  | {
      type: 'combined';
      requestId: number;
      mainDeck: number[];
      groups: ProbabilityGroup[];
      drawCount: number;
      seed: number;
      iterations: number;
    }
  | {
      type: 'batch';
      requestId: number;
      mainDeck: number[];
      groups: ProbabilityGroup[];
      drawCount: number;
      seed: number;
      iterations: number;
    };

export type ProbabilityWorkerResponse =
  | { type: 'progress'; requestId: number; progress: number }
  | { type: 'combined-result'; requestId: number; result: CombinedProbabilityResult }
  | { type: 'batch-result'; requestId: number; result: BatchSimulationResult }
  | { type: 'error'; requestId: number; message: string };

self.onmessage = (event: MessageEvent<ProbabilityWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'combined') {
      const result = computeCombinedProbability(msg.mainDeck, msg.groups, msg.drawCount, {
        seed: msg.seed,
        iterations: msg.iterations,
        onProgress: (progress) => {
          const progressMsg: ProbabilityWorkerResponse = {
            type: 'progress',
            requestId: msg.requestId,
            progress,
          };
          self.postMessage(progressMsg);
        },
      });
      const response: ProbabilityWorkerResponse = {
        type: 'combined-result',
        requestId: msg.requestId,
        result,
      };
      self.postMessage(response);
      return;
    }

    const prng = createMulberry32(normalizeSeed(msg.seed));
    const result = simulateBatchHands(
      msg.mainDeck,
      msg.groups,
      msg.drawCount,
      msg.iterations,
      prng,
      (progress) => {
        const progressMsg: ProbabilityWorkerResponse = {
          type: 'progress',
          requestId: msg.requestId,
          progress,
        };
        self.postMessage(progressMsg);
      },
    );
    const response: ProbabilityWorkerResponse = {
      type: 'batch-result',
      requestId: msg.requestId,
      result,
    };
    self.postMessage(response);
  } catch (err: unknown) {
    const response: ProbabilityWorkerResponse = {
      type: 'error',
      requestId: msg.requestId,
      message: err instanceof Error ? err.message : 'Simulation failed.',
    };
    self.postMessage(response);
  }
};
