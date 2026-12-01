import type { BatchSimulationResult, ProbabilityGroup } from '@ygo-gaia/deck-core';
import { useEffect, useRef, useState } from 'react';

import { createProbabilityClient, type ProbabilityClient } from '../probabilityClient.js';

export interface BatchHistogramProps {
  mainDeck: ReadonlyArray<number>;
  groups: ReadonlyArray<ProbabilityGroup>;
  drawCount: number;
  seed: number;
}

/** Optional batch hand simulator with visual bars and an accessible text/table equivalent. */
export function BatchHistogram({ mainDeck, groups, drawCount, seed }: BatchHistogramProps) {
  const [iterations, setIterations] = useState(10_000);
  const [result, setResult] = useState<BatchSimulationResult | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const clientRef = useRef<ProbabilityClient | null>(null);

  useEffect(() => {
    const client = createProbabilityClient({
      onProgress: (p) => {
        setProgress(p);
      },
      onBatchResult: (res) => {
        setResult(res);
        setProgress(null);
      },
    });
    clientRef.current = client;
    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, []);

  const handleRun = () => {
    if (mainDeck.length === 0) {
      return;
    }
    setProgress(0);
    clientRef.current?.runBatch({
      mainDeck,
      groups,
      drawCount,
      seed,
      iterations,
    });
  };

  return (
    <section
      aria-label="Batch hand simulation"
      className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Batch Simulation</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="batch-iterations" className="text-[var(--text-muted)]">
            Hands:
          </label>
          <select
            id="batch-iterations"
            value={iterations}
            onChange={(event) => {
              setIterations(Number(event.target.value));
            }}
            className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
          >
            <option value={1000}>1,000</option>
            <option value={10000}>10,000</option>
            <option value={100000}>100,000</option>
          </select>
          <button
            type="button"
            disabled={mainDeck.length === 0 || groups.length === 0}
            onClick={handleRun}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-medium hover:border-[var(--accent)] disabled:opacity-40"
          >
            Run simulation
          </button>
        </div>
      </div>

      {progress !== null ? (
        <div
          role="progressbar"
          aria-label="Batch simulation progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="h-2 w-full overflow-hidden rounded bg-[var(--surface)]"
        >
          <div
            className="h-full bg-[var(--accent)] transition-all"
            style={{ width: `${String(Math.round(progress * 100))}%` }}
          />
        </div>
      ) : null}

      {result !== null ? (
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-muted)]" aria-live="polite">
            Simulated {String(result.iterations)} hands: {String(result.successCount)} satisfied all
            groups ({(result.successRate * 100).toFixed(2)}%).
          </p>

          <div aria-hidden="true" className="space-y-1.5">
            {result.histogram.map((bucket) => (
              <div key={bucket.value} className="flex items-center gap-2 text-xs">
                <span className="w-24 text-[var(--text-muted)]">
                  {String(bucket.value)}/{String(groups.length)} groups
                </span>
                <div className="h-3 flex-1 overflow-hidden rounded bg-[var(--surface)]">
                  <div
                    className="h-full bg-[var(--accent)]"
                    style={{ width: `${String(Math.round(bucket.frequency * 100))}%` }}
                  />
                </div>
                <span className="w-16 text-right">{(bucket.frequency * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>

          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">
              Histogram of satisfied card groups across {String(result.iterations)} simulated hands
            </caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                <th className="py-1 pr-3 font-medium">Groups satisfied</th>
                <th className="py-1 pr-3 font-medium">Hands</th>
                <th className="py-1 font-medium">Percentage</th>
              </tr>
            </thead>
            <tbody>
              {result.histogram.map((bucket) => (
                <tr key={bucket.value} className="border-b border-[var(--border)]/50">
                  <td className="py-1 pr-3">
                    {String(bucket.value)} of {String(groups.length)}
                  </td>
                  <td className="py-1 pr-3">{String(bucket.count)}</td>
                  <td className="py-1">{(bucket.frequency * 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">
          Run a batch simulation to inspect the distribution of satisfied groups.
        </p>
      )}
    </section>
  );
}
