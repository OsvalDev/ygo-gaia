import {
  computeCombinedProbability,
  DEFAULT_MONTE_CARLO_ITERATIONS,
  estimateDpStateCount,
  MAX_EXACT_DP_STATES,
  MAX_EXACT_GROUPS,
  type CombinedProbabilityResult,
  type ProbabilityGroup,
} from '@ygo-gaia/deck-core';
import { useEffect, useMemo, useRef, useState } from 'react';

import { createProbabilityClient, type ProbabilityClient } from '../probabilityClient.js';

export interface ProbabilityPanelProps {
  mainDeck: ReadonlyArray<number>;
  groups: ReadonlyArray<ProbabilityGroup>;
  drawCount: number;
  seed: number;
}

function formatPct(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

/** Displays per-group and combined opening-hand probabilities (exact DP or Monte Carlo Worker). */
export function ProbabilityPanel({ mainDeck, groups, drawCount, seed }: ProbabilityPanelProps) {
  const canComputeExact = useMemo(
    () =>
      groups.length <= MAX_EXACT_GROUPS &&
      estimateDpStateCount(groups, drawCount) <= MAX_EXACT_DP_STATES,
    [drawCount, groups],
  );

  const exactResult = useMemo<CombinedProbabilityResult | null>(() => {
    if (mainDeck.length === 0 || groups.length === 0 || !canComputeExact) {
      return null;
    }
    return computeCombinedProbability(mainDeck, groups, drawCount);
  }, [canComputeExact, drawCount, groups, mainDeck]);

  const [workerResult, setWorkerResult] = useState<CombinedProbabilityResult | null>(null);
  const [workerProgress, setWorkerProgress] = useState<number | null>(null);
  const [workerError, setWorkerError] = useState<string | null>(null);
  const clientRef = useRef<ProbabilityClient | null>(null);

  useEffect(() => {
    const client = createProbabilityClient({
      onProgress: (p) => {
        setWorkerProgress(p);
      },
      onCombinedResult: (res) => {
        setWorkerResult(res);
        setWorkerProgress(null);
        setWorkerError(null);
      },
      onError: (msg) => {
        setWorkerError(msg);
        setWorkerProgress(null);
      },
    });
    clientRef.current = client;
    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mainDeck.length === 0 || groups.length === 0 || canComputeExact) {
      return;
    }
    clientRef.current?.runCombined({
      mainDeck,
      groups,
      drawCount,
      seed,
      iterations: DEFAULT_MONTE_CARLO_ITERATIONS,
    });
  }, [canComputeExact, drawCount, groups, mainDeck, seed]);

  const activeResult = canComputeExact ? exactResult : workerResult;

  return (
    <section
      aria-label="Opening hand probabilities"
      className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          Probabilities{' '}
          <span className="text-xs font-normal text-[var(--text-muted)]">
            (Main {String(mainDeck.length)} · Draw {String(drawCount)})
          </span>
        </h2>

        {activeResult !== null ? (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              activeResult.isApproximate
                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {activeResult.isApproximate
              ? `Approximate (${String(activeResult.iterations ?? DEFAULT_MONTE_CARLO_ITERATIONS)} Monte Carlo)`
              : 'Exact'}
          </span>
        ) : null}
      </div>

      {mainDeck.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          Add cards to Main Deck to calculate probabilities.
        </p>
      ) : groups.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          Define at least one card group to calculate opening probabilities.
        </p>
      ) : (
        <>
          {!canComputeExact && workerProgress !== null ? (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-[var(--text-muted)]">
                <span>Running Monte Carlo simulation…</span>
                <span>{String(Math.round(workerProgress * 100))}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Monte Carlo calculation progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(workerProgress * 100)}
                className="h-2 w-full overflow-hidden rounded bg-[var(--surface)]"
              >
                <div
                  className="h-full bg-[var(--accent)] transition-all"
                  style={{ width: `${String(Math.round(workerProgress * 100))}%` }}
                />
              </div>
            </div>
          ) : null}

          {workerError !== null ? (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {workerError}
            </p>
          ) : null}

          {activeResult !== null ? (
            <div className="space-y-3">
              <div
                aria-live="polite"
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                <p className="text-xs text-[var(--text-muted)]">
                  Combined probability (all groups satisfied)
                </p>
                <p className="text-2xl font-bold tracking-tight">
                  {formatPct(activeResult.combinedProbability)}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                      <th className="py-1.5 pr-3 font-medium">Group</th>
                      <th className="py-1.5 pr-3 font-medium">Cards in Deck</th>
                      <th className="py-1.5 pr-3 font-medium">Min Required</th>
                      <th className="py-1.5 font-medium">P(meet group)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeResult.perGroup.map((row) => (
                      <tr key={row.groupId} className="border-b border-[var(--border)]/50">
                        <td className="py-1.5 pr-3 font-medium">{row.name}</td>
                        <td className="py-1.5 pr-3">{String(row.matchingCardsInDeck)}</td>
                        <td className="py-1.5 pr-3">{String(row.minCount)}</td>
                        <td className="py-1.5 font-semibold">{formatPct(row.probability)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
