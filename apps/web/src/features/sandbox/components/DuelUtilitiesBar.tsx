import { DUEL_PHASES, type DuelPhase, type DuelUtilities } from '@ygo-gaia/deck-core';
import { useState } from 'react';

export interface DuelUtilitiesBarProps {
  utilities: DuelUtilities;
  disabled?: boolean;
  onAdjustLp: (delta: number) => void;
  onSetLp: (lp: number) => void;
  onHalveLp: () => void;
  onFlipCoin: () => void;
  onRollDie: () => void;
  onSetPhase: (phase: DuelPhase) => void;
  onNextTurn: () => void;
}

/** Manual duel utilities bar: LP counter, coin flip, d6 roll, turn counter, and phase selector. */
export function DuelUtilitiesBar({
  utilities,
  disabled = false,
  onAdjustLp,
  onSetLp,
  onHalveLp,
  onFlipCoin,
  onRollDie,
  onSetPhase,
  onNextTurn,
}: DuelUtilitiesBarProps) {
  const [customLp, setCustomLp] = useState('');

  return (
    <section
      aria-label="Duel utilities"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs"
    >
      {/* LP Counter */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold">LP: {String(utilities.lp)}</span>
        {[-1000, -500, -100, 100, 500, 1000].map((delta) => (
          <button
            key={delta}
            type="button"
            disabled={disabled}
            onClick={() => {
              onAdjustLp(delta);
            }}
            className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono hover:bg-[var(--surface)] disabled:opacity-50"
          >
            {delta > 0 ? `+${String(delta)}` : String(delta)}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled}
          onClick={onHalveLp}
          className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface)] disabled:opacity-50"
        >
          ÷2
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSetLp(8000);
          }}
          className="rounded border border-[var(--border)] px-1.5 py-0.5 hover:bg-[var(--surface)] disabled:opacity-50"
        >
          8000
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = Number(customLp);
            if (Number.isFinite(parsed)) {
              onSetLp(parsed);
              setCustomLp('');
            }
          }}
          className="flex items-center gap-1"
        >
          <input
            type="number"
            aria-label="Custom LP"
            value={customLp}
            onChange={(e) => {
              setCustomLp(e.target.value);
            }}
            placeholder="LP"
            className="w-16 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5"
          />
          <button
            type="submit"
            disabled={disabled}
            className="rounded border border-[var(--border)] px-1.5 py-0.5 disabled:opacity-50"
          >
            Set
          </button>
        </form>
      </div>

      {/* Coin & Die */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onFlipCoin}
          className="rounded border border-[var(--border)] px-2 py-1 font-medium hover:bg-[var(--surface)] disabled:opacity-50"
        >
          Coin{utilities.lastCoin !== undefined ? `: ${utilities.lastCoin}` : ''}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onRollDie}
          className="rounded border border-[var(--border)] px-2 py-1 font-medium hover:bg-[var(--surface)] disabled:opacity-50"
        >
          d6{utilities.lastDie !== undefined ? `: ${String(utilities.lastDie)}` : ''}
        </button>
      </div>

      {/* Turn & Phase */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold">Turn {String(utilities.turn)}</span>
        <button
          type="button"
          disabled={disabled}
          onClick={onNextTurn}
          className="rounded border border-[var(--border)] px-2 py-0.5 font-medium hover:bg-[var(--surface)] disabled:opacity-50"
        >
          Next Turn
        </button>
        <div role="group" aria-label="Duel phase" className="flex gap-1">
          {DUEL_PHASES.map((phase) => (
            <button
              key={phase}
              type="button"
              disabled={disabled}
              aria-pressed={utilities.phase === phase}
              onClick={() => {
                onSetPhase(phase);
              }}
              className={`rounded border px-1.5 py-0.5 font-medium ${
                utilities.phase === phase
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'border-[var(--border)] hover:bg-[var(--surface)]'
              } disabled:opacity-50`}
            >
              {phase}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
