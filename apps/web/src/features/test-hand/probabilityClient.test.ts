import type {
  BatchSimulationResult,
  CombinedProbabilityResult,
  ProbabilityGroup,
} from '@ygo-gaia/deck-core';
import { describe, expect, it, vi } from 'vitest';

import { createProbabilityClient } from './probabilityClient.js';

describe('probabilityClient', () => {
  it('runs combined and batch simulations with progress in fallback mode (NFR-001)', () => {
    const onProgress = vi.fn<(progress: number) => void>();
    const onCombinedResult = vi.fn<(result: CombinedProbabilityResult) => void>();
    const onBatchResult = vi.fn<(result: BatchSimulationResult) => void>();

    const client = createProbabilityClient({
      onProgress,
      onCombinedResult,
      onBatchResult,
    });

    const deck = Array.from({ length: 40 }, (_, i) => 1000 + i);
    const groups: ProbabilityGroup[] = Array.from({ length: 7 }, (_, g) => ({
      id: `g-${String(g)}`,
      name: `Group ${String(g)}`,
      minCount: 1,
      cardIds: [1000 + g, 1010 + g],
    }));

    client.runCombined({
      mainDeck: deck,
      groups,
      drawCount: 5,
      seed: 123,
      iterations: 200,
    });

    expect(onProgress).toHaveBeenCalled();
    expect(onCombinedResult).toHaveBeenCalledTimes(1);
    expect(onCombinedResult.mock.calls[0]?.[0]?.isApproximate).toBe(true);

    client.runBatch({
      mainDeck: deck,
      groups: groups.slice(0, 2),
      drawCount: 5,
      seed: 123,
      iterations: 150,
    });

    expect(onBatchResult).toHaveBeenCalledTimes(1);
    expect(onBatchResult.mock.calls[0]?.[0]?.iterations).toBe(150);

    client.dispose();
  });
});
