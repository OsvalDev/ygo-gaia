import type { ValidationResult } from '@ygo-gaia/deck-core';

import { formatValidationMessage } from '../../../lib/messages.js';

export interface ValidationPanelProps {
  result: ValidationResult;
  formatLabel: string;
  onHighlightCards: (cardIds: number[]) => void;
}

/** Accessible deck validation badge and interactive issue list with live summary. */
export function ValidationPanel({ result, formatLabel, onHighlightCards }: ValidationPanelProps) {
  const errorCount = result.issues.filter((i) => i.severity === 'error').length;
  const warningCount = result.issues.filter((i) => i.severity === 'warning').length;

  return (
    <section
      aria-label="Deck validation"
      className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              result.valid ? 'bg-emerald-700 text-white' : 'bg-red-700 text-white'
            }`}
          >
            {result.valid ? `Valid (${formatLabel})` : `Invalid (${formatLabel})`}
          </span>
          <p role="status" aria-live="polite" className="text-xs text-[var(--text-muted)]">
            {errorCount === 0 && warningCount === 0
              ? 'No issues found.'
              : `${String(errorCount)} error(s), ${String(warningCount)} warning(s).`}
          </p>
        </div>
      </div>

      {result.issues.length > 0 ? (
        <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
          {result.issues.map((issue, idx) => {
            const msg = formatValidationMessage(issue);
            const hasCards = issue.cardIds.length > 0;
            return (
              <li
                key={`${issue.code}-${String(idx)}`}
                className={`rounded border px-2.5 py-1.5 ${
                  issue.severity === 'error'
                    ? 'border-red-500/40 bg-red-500/10'
                    : 'border-amber-500/40 bg-amber-500/10'
                }`}
              >
                {hasCards ? (
                  <button
                    type="button"
                    onClick={() => {
                      onHighlightCards(issue.cardIds);
                    }}
                    onFocus={() => {
                      onHighlightCards(issue.cardIds);
                    }}
                    className="w-full text-left underline decoration-dotted hover:text-[var(--accent)] focus:outline-2 focus:outline-[var(--accent)]"
                  >
                    <span className="sr-only">{issue.severity}: </span>
                    {msg}
                  </button>
                ) : (
                  <span>
                    <span className="sr-only">{issue.severity}: </span>
                    {msg}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
