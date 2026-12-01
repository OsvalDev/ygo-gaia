import type { Card, DeckFormat, HandState, TurnOrder } from '@ygo-gaia/deck-core';
import { useState } from 'react';

import { CardTileVisual } from '../../../components/CardTile.js';
import { resolveAssetUrl } from '../../card-search/index.js';

export interface HandViewProps {
  handState: HandState;
  cardIndex: ReadonlyMap<number, Card>;
  format: DeckFormat;
  turnOrder: TurnOrder;
  onTurnOrderChange: (next: TurnOrder) => void;
  onRedraw: (seedInput?: string) => void;
  onDrawNext: () => void;
}

/** Opening hand viewer with synchronized Going 1st/2nd toggle, redraw, draw-next, and seed input. */
export function HandView({
  handState,
  cardIndex,
  format,
  turnOrder,
  onTurnOrderChange,
  onRedraw,
  onDrawNext,
}: HandViewProps) {
  const [seedInput, setSeedInput] = useState(String(handState.seed));

  return (
    <section
      aria-label="Opening hand simulator"
      className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">
            Test Hand{' '}
            <span className="text-xs font-normal text-[var(--text-muted)]">
              ({String(handState.hand.length)} in hand · {String(handState.remaining.length)} left)
            </span>
          </h2>

          <div
            role="group"
            aria-label="Turn order"
            className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs"
          >
            <button
              type="button"
              aria-pressed={turnOrder === 'first'}
              onClick={() => {
                onTurnOrderChange('first');
              }}
              className={`rounded px-2.5 py-1 font-medium ${
                turnOrder === 'first'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Going 1st (5)
            </button>
            <button
              type="button"
              aria-pressed={turnOrder === 'second'}
              onClick={() => {
                onTurnOrderChange('second');
              }}
              className={`rounded px-2.5 py-1 font-medium ${
                turnOrder === 'second'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Going 2nd (6)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onRedraw();
            }}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
          >
            Redraw
          </button>
          <button
            type="button"
            disabled={handState.remaining.length === 0}
            onClick={onDrawNext}
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] disabled:opacity-40"
          >
            Draw next card
          </button>
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onRedraw(seedInput);
        }}
        className="flex flex-wrap items-center gap-2 text-xs"
      >
        <label htmlFor="test-hand-seed" className="text-[var(--text-muted)]">
          Seed:
        </label>
        <input
          id="test-hand-seed"
          type="text"
          value={seedInput}
          onChange={(event) => {
            setSeedInput(event.target.value);
          }}
          className="w-36 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
        />
        <button
          type="submit"
          className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-medium hover:border-[var(--accent)]"
        >
          Apply seed
        </button>
        <span className="text-[var(--text-muted)]">
          Active seed: <code>{String(handState.seed)}</code>
        </span>
      </form>

      {handState.hand.length === 0 ? (
        <p className="rounded border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
          No cards in hand. Add cards to Main Deck to draw a test hand.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
          {handState.hand.map((cardId, idx) => (
            <li
              key={`${String(idx)}-${String(cardId)}`}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 text-xs"
            >
              <CardTileVisual
                cardId={cardId}
                card={cardIndex.get(cardId)}
                format={format}
                imageUrl={(() => {
                  const small = cardIndex.get(cardId)?.image.small;
                  return small !== null && small !== undefined ? resolveAssetUrl(small) : null;
                })()}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
