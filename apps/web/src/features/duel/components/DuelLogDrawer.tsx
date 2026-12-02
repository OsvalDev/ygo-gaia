import type { Card } from '@ygo-gaia/deck-core';
import type { ChainLinkState, DuelLogEntry } from '@ygo-gaia/engine';

export interface DuelLogDrawerProps {
  readonly log: ReadonlyArray<DuelLogEntry>;
  readonly chain: ReadonlyArray<ChainLinkState>;
  readonly cardsById: ReadonlyMap<number, Card>;
}

/** Chronological duel log and active chain stack display. */
export function DuelLogDrawer({ log, chain, cardsById }: DuelLogDrawerProps) {
  return (
    <aside
      aria-label="Duel Log"
      className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
    >
      <h2 className="text-sm font-semibold">Duel Log</h2>

      {chain.length > 0 && (
        <div className="rounded border border-[var(--accent)] p-2 text-xs">
          <p className="font-semibold">Active Chain</p>
          <ul className="mt-1 space-y-0.5">
            {chain.map((link) => (
              <li key={link.chainCount}>
                CL{link.chainCount}:{' '}
                {cardsById.get(link.code)?.name ?? `Card #${String(link.code)}`}
                {link.resolving ? ' (Resolving)' : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {log.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">No duel events yet.</p>
      ) : (
        <ol className="space-y-1 text-xs">
          {log.map((entry) => (
            <li key={entry.id} className="border-b border-[var(--border)] pb-1">
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                [T{entry.turn} {entry.phase}]
              </span>{' '}
              {entry.text}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
