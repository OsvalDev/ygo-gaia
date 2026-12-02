import type { Card } from '@ygo-gaia/deck-core';
import { POS, type EnginePrompt, type PlayerResponseChoice } from '@ygo-gaia/engine';
import { useState } from 'react';

export interface DuelPromptPanelProps {
  readonly prompt: EnginePrompt | null;
  readonly cardsById: ReadonlyMap<number, Card>;
  readonly onRespond: (choice: PlayerResponseChoice) => void;
}

function cardLabel(cardsById: ReadonlyMap<number, Card>, code: number): string {
  return cardsById.get(code)?.name ?? `Card #${String(code)}`;
}

/** Keyboard-operable prompt panel for all ocgcore legal-move and chain decisions. */
export function DuelPromptPanel({ prompt, cardsById, onRespond }: DuelPromptPanelProps) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);

  if (prompt === null) {
    return (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-sm text-[var(--text-muted)]">
        Waiting for duel start or resolution…
      </div>
    );
  }

  if (prompt.kind === 'idle') {
    const { actions } = prompt;
    return (
      <section
        aria-label="Legal Main Phase Actions"
        className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h2 className="text-sm font-semibold">Legal Actions</h2>
        <div className="flex flex-wrap gap-2">
          {actions.summonable.map((c, idx) => (
            <button
              key={`summon-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'summon', index: idx });
              }}
              className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
            >
              Normal Summon {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.specialSummonable.map((c, idx) => (
            <button
              key={`spsummon-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'spsummon', index: idx });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Special Summon {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.activatable.map((c, idx) => (
            <button
              key={`activate-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'activate', index: idx });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Activate {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.monsterSettable.map((c, idx) => (
            <button
              key={`mset-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'mset', index: idx });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs"
            >
              Set {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.spellSettable.map((c, idx) => (
            <button
              key={`sset-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'sset', index: idx });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs"
            >
              Set Spell/Trap {cardLabel(cardsById, c.code)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-2">
          {actions.canBattlePhase && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'to_bp' });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Enter Battle Phase
            </button>
          )}
          {actions.canEndPhase && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'to_ep' });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              End Turn
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'battle') {
    const { actions } = prompt;
    return (
      <section
        aria-label="Battle Phase Actions"
        className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h2 className="text-sm font-semibold">Battle Phase</h2>
        <div className="flex flex-wrap gap-2">
          {actions.attackable.map((c, idx) => (
            <button
              key={`atk-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'battle', action: 'attack', index: idx });
              }}
              className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
            >
              Attack with {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.canMainPhase2 && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'battle', action: 'to_mp2' });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Main Phase 2
            </button>
          )}
          {actions.canEndPhase && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'battle', action: 'to_ep' });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              End Turn
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'chain') {
    return (
      <section
        aria-label="Chain Prompt"
        className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h2 className="text-sm font-semibold">Chain Window</h2>
        <div className="flex flex-wrap gap-2">
          {prompt.chains.map((c, idx) => (
            <button
              key={`chain-${String(c.code)}-${String(idx)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'chain', index: idx });
              }}
              className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
            >
              Chain {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {!prompt.forced && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'chain', index: null });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Pass / Resolve Chain
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_card' || prompt.kind === 'select_tribute') {
    const toggle = (idx: number) => {
      setSelectedIndices((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
      );
    };
    const kind = prompt.kind;
    return (
      <section
        aria-label="Card Selection Prompt"
        className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h3 className="text-sm font-semibold">
          Select {String(prompt.min)}–{String(prompt.max)} card(s)
        </h3>
        <div className="flex flex-wrap gap-2">
          {prompt.candidates.map((c, idx) => {
            const active = selectedIndices.includes(idx);
            return (
              <button
                key={`sel-${String(c.code)}-${String(idx)}`}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  toggle(idx);
                }}
                className={`rounded border px-3 py-1.5 text-xs font-medium ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'border-[var(--border)]'
                }`}
              >
                {cardLabel(cardsById, c.code)}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={selectedIndices.length < prompt.min || selectedIndices.length > prompt.max}
            onClick={() => {
              onRespond({ kind, indices: selectedIndices });
              setSelectedIndices([]);
            }}
            className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] disabled:opacity-50"
          >
            Confirm Selection
          </button>
          {prompt.cancelable && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind, indices: null });
                setSelectedIndices([]);
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs"
            >
              Cancel
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_position') {
    return (
      <section
        aria-label="Select Position"
        className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h3 className="text-sm font-semibold">
          Choose Position for {cardLabel(cardsById, prompt.code)}
        </h3>
        <div className="flex gap-2">
          {(prompt.positionsMask & POS.FACEUP_ATTACK) !== 0 && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'select_position', position: POS.FACEUP_ATTACK });
              }}
              className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
            >
              Face-up Attack
            </button>
          )}
          {(prompt.positionsMask & POS.FACEUP_DEFENSE) !== 0 && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'select_position', position: POS.FACEUP_DEFENSE });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Face-up Defense
            </button>
          )}
          {(prompt.positionsMask & POS.FACEDOWN_DEFENSE) !== 0 && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'select_position', position: POS.FACEDOWN_DEFENSE });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              Face-down Defense
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_yesno' || prompt.kind === 'select_effectyn') {
    const kind = prompt.kind;
    return (
      <section
        aria-label="Confirmation Prompt"
        className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h3 className="text-sm font-semibold">
          {kind === 'select_effectyn'
            ? `Activate ${cardLabel(cardsById, prompt.code)}?`
            : 'Confirm Effect?'}
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              onRespond({ kind, yes: true });
            }}
            className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => {
              onRespond({ kind, yes: false });
            }}
            className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
          >
            No
          </button>
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_place') {
    const mmzAvailable = [0, 1, 2, 3, 4].filter((seq) => (prompt.fieldMask & (1 << seq)) === 0);
    const stzAvailable = [0, 1, 2, 3, 4].filter(
      (seq) => (prompt.fieldMask & (1 << (seq + 8))) === 0,
    );
    const useSzone = mmzAvailable.length === 0 && stzAvailable.length > 0;
    const zones = useSzone ? stzAvailable : mmzAvailable;
    const location = useSzone ? 0x08 : 0x04;
    const prefix = useSzone ? 'STZ' : 'MMZ';

    return (
      <section
        aria-label="Zone Selection"
        className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
      >
        <h2 className="text-sm font-semibold">
          {useSzone ? 'Select Spell/Trap Zone' : 'Select Monster Zone'}
        </h2>
        <div className="flex gap-2">
          {zones.map((seq) => (
            <button
              key={`zone-${prefix}-${String(seq)}`}
              type="button"
              onClick={() => {
                onRespond({
                  kind: 'select_place',
                  places: [{ player: prompt.player, location, sequence: seq }],
                });
              }}
              className="rounded border border-[var(--border)] px-3 py-1.5 text-xs font-medium"
            >
              {prefix} {seq + 1}
            </button>
          ))}
        </div>
      </section>
    );
  }

  return null;
}
