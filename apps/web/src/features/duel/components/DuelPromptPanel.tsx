import type { Card } from '@ygo-gaia/deck-core';
import { POS, type EnginePrompt, type PlayerResponseChoice } from '@ygo-gaia/engine';
import { useState } from 'react';

import { CardArtwork } from './CardArtwork.js';

export interface DuelPromptPanelProps {
  readonly prompt: EnginePrompt | null;
  readonly cardsById: ReadonlyMap<number, Card>;
  readonly onRespond: (choice: PlayerResponseChoice) => void;
  readonly onInspectCard?: (code: number) => void;
}

function cardLabel(cardsById: ReadonlyMap<number, Card>, code: number): string {
  return cardsById.get(code)?.name ?? `Card #${String(code)}`;
}

/** Keyboard-operable prompt panel for all ocgcore legal-move, chain, and selection decisions. */
export function DuelPromptPanel({
  prompt,
  cardsById,
  onRespond,
  onInspectCard,
}: DuelPromptPanelProps) {
  const [selectionState, setSelectionState] = useState<{
    promptRef: EnginePrompt | null;
    indices: number[];
  }>({ promptRef: null, indices: [] });

  const selectedIndices = selectionState.promptRef === prompt ? selectionState.indices : [];

  const toggleIndex = (idx: number) => {
    setSelectionState((prev) => {
      const current = prev.promptRef === prompt ? prev.indices : [];
      const next = current.includes(idx) ? current.filter((i) => i !== idx) : [...current, idx];
      return { promptRef: prompt, indices: next };
    });
  };

  if (prompt === null) {
    return (
      <div className="rounded-lg border border-cyan-500/30 bg-[#0b1022] p-3 text-sm text-slate-300">
        Waiting for duel start or resolution…
      </div>
    );
  }

  if (prompt.kind === 'idle') {
    const { actions } = prompt;
    return (
      <section
        aria-label="Legal Main Phase Actions"
        className="space-y-3 rounded-lg border border-cyan-500/30 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">Legal Actions</h2>
        <div className="flex flex-wrap gap-2">
          {actions.summonable.map((c, idx) => (
            <button
              key={`summon-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'idle', action: 'summon', index: idx });
              }}
              className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Normal Summon {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.specialSummonable.map((c, idx) => (
            <button
              key={`spsummon-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'idle', action: 'spsummon', index: idx });
              }}
              className="rounded border border-amber-400/60 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              Special Summon {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.activatable.map((c, idx) => (
            <button
              key={`activate-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'idle', action: 'activate', index: idx });
              }}
              className="rounded border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              Activate {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.monsterSettable.map((c, idx) => (
            <button
              key={`mset-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'idle', action: 'mset', index: idx });
              }}
              className="rounded border border-white/20 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
            >
              Set {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.spellSettable.map((c, idx) => (
            <button
              key={`sset-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'idle', action: 'sset', index: idx });
              }}
              className="rounded border border-white/20 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
            >
              Set Spell/Trap {cardLabel(cardsById, c.code)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-2">
          {actions.canBattlePhase && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'idle', action: 'to_bp' });
              }}
              className="rounded border border-cyan-500/40 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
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
              className="rounded border border-rose-500/40 bg-slate-900 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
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
        className="space-y-3 rounded-lg border border-cyan-500/30 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-amber-200">Battle Phase</h2>
        <div className="flex flex-wrap gap-2">
          {actions.attackable.map((c, idx) => (
            <button
              key={`atk-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'battle', action: 'attack', index: idx });
              }}
              className="rounded bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
            >
              Attack with {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.activatable.map((c, idx) => (
            <button
              key={`batk-act-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'battle', action: 'activate', index: idx });
              }}
              className="rounded border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200"
            >
              Activate {cardLabel(cardsById, c.code)}
            </button>
          ))}
          {actions.canMainPhase2 && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'battle', action: 'to_mp2' });
              }}
              className="rounded border border-cyan-500/40 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-200"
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
              className="rounded border border-rose-500/40 bg-slate-900 px-3 py-1.5 text-xs font-medium text-rose-200"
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
        className="space-y-3 rounded-lg border border-amber-400/50 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-amber-200">Chain Window</h2>
        <div className="flex flex-wrap items-center gap-2">
          {prompt.chains.map((c, idx) => (
            <button
              key={`chain-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'chain', index: idx });
              }}
              className="flex items-center gap-2 rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/30"
            >
              <span className="w-7">
                <CardArtwork card={cardsById.get(c.code)} code={c.code} />
              </span>
              <span>Chain {cardLabel(cardsById, c.code)}</span>
            </button>
          ))}
          {!prompt.forced && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'chain', index: null });
              }}
              className="rounded border border-cyan-500/40 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
            >
              Pass / Resolve Chain
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_card' || prompt.kind === 'select_tribute') {
    const kind = prompt.kind;
    return (
      <section
        aria-label="Card Selection Prompt"
        className="space-y-3 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">
          Select {String(prompt.min)}–{String(prompt.max)} card(s)
        </h2>
        <div className="flex flex-wrap gap-2">
          {prompt.candidates.map((c, idx) => {
            const active = selectedIndices.includes(idx);
            return (
              <button
                key={`sel-${String(c.code)}-${String(idx)}`}
                type="button"
                aria-pressed={active}
                onMouseEnter={() => {
                  onInspectCard?.(c.code);
                }}
                onFocus={() => {
                  onInspectCard?.(c.code);
                }}
                onClick={() => {
                  onInspectCard?.(c.code);
                  toggleIndex(idx);
                }}
                className={`flex w-20 flex-col items-center gap-1 rounded border p-1 text-center text-[11px] font-medium transition ${
                  active
                    ? 'border-cyan-300 bg-cyan-500/30 text-white ring-2 ring-cyan-300'
                    : 'border-white/20 bg-slate-900 text-slate-200 hover:border-cyan-400/60'
                }`}
              >
                <CardArtwork card={cardsById.get(c.code)} code={c.code} />
                <span className="line-clamp-2 leading-tight">{cardLabel(cardsById, c.code)}</span>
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
            }}
            className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-50"
          >
            Confirm Selection
          </button>
          {prompt.cancelable && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind, indices: null });
              }}
              className="rounded border border-white/20 px-3 py-1.5 text-xs text-slate-200"
            >
              Cancel
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_unselect_card') {
    return (
      <section
        aria-label="Select or Finish Card Selection"
        className="space-y-3 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">
          Select Card ({String(prompt.min)}–{String(prompt.max)})
        </h2>
        <div className="flex flex-wrap gap-2">
          {prompt.selectable.map((c, idx) => (
            <button
              key={`unsel-${String(c.code)}-${String(idx)}`}
              type="button"
              onMouseEnter={() => {
                onInspectCard?.(c.code);
              }}
              onClick={() => {
                onRespond({ kind: 'select_unselect_card', index: idx });
              }}
              className="flex w-20 flex-col items-center gap-1 rounded border border-cyan-400/50 bg-slate-900 p-1 text-[11px] hover:border-cyan-300"
            >
              <CardArtwork card={cardsById.get(c.code)} code={c.code} />
              <span className="line-clamp-2 leading-tight">{cardLabel(cardsById, c.code)}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {(prompt.finishable || prompt.cancelable) && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'select_unselect_card', index: null });
              }}
              className="rounded border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              {prompt.finishable ? 'Finish Selection' : 'Cancel'}
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_sum') {
    const allCandidates = [...prompt.mustSelect, ...prompt.candidates];
    return (
      <section
        aria-label="Sum Selection Prompt"
        className="space-y-3 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">
          Select Materials (Target Sum: {String(prompt.targetSum)})
        </h2>
        <div className="flex flex-wrap gap-2">
          {allCandidates.map((c, idx) => {
            const active = selectedIndices.includes(idx);
            return (
              <button
                key={`sum-${String(c.code)}-${String(idx)}`}
                type="button"
                aria-pressed={active}
                onMouseEnter={() => {
                  onInspectCard?.(c.code);
                }}
                onClick={() => {
                  toggleIndex(idx);
                }}
                className={`flex w-20 flex-col items-center gap-1 rounded border p-1 text-[11px] ${
                  active
                    ? 'border-cyan-300 bg-cyan-500/30 ring-2 ring-cyan-300'
                    : 'border-white/20 bg-slate-900'
                }`}
              >
                <CardArtwork card={cardsById.get(c.code)} code={c.code} />
                <span className="line-clamp-1">{cardLabel(cardsById, c.code)}</span>
                <span className="font-mono text-[10px] text-amber-300">Val: {c.value}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => {
            onRespond({ kind: 'select_sum', indices: selectedIndices });
          }}
          className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
        >
          Confirm Sum
        </button>
      </section>
    );
  }

  if (prompt.kind === 'select_position') {
    return (
      <section
        aria-label="Select Position"
        className="space-y-2 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">
          Choose Position for {cardLabel(cardsById, prompt.code)}
        </h2>
        <div className="flex flex-wrap gap-2">
          {(prompt.positionsMask & POS.FACEUP_ATTACK) !== 0 && (
            <button
              type="button"
              onClick={() => {
                onRespond({ kind: 'select_position', position: POS.FACEUP_ATTACK });
              }}
              className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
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
              className="rounded border border-cyan-500/40 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-200"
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
              className="rounded border border-white/20 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              Face-down Defense
            </button>
          )}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_option') {
    return (
      <section
        aria-label="Effect Option Prompt"
        className="space-y-2 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">Choose an Effect Option</h2>
        <div className="flex flex-wrap gap-2">
          {prompt.options.map((descId, idx) => (
            <button
              key={`opt-${String(idx)}-${String(descId)}`}
              type="button"
              onClick={() => {
                onRespond({ kind: 'select_option', index: idx });
              }}
              className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Option {idx + 1}
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (prompt.kind === 'select_yesno' || prompt.kind === 'select_effectyn') {
    const kind = prompt.kind;
    return (
      <section
        aria-label="Confirmation Prompt"
        className="space-y-2 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
      >
        <h2 className="text-sm font-semibold text-cyan-200">
          {kind === 'select_effectyn'
            ? `Activate ${cardLabel(cardsById, prompt.code)}?`
            : 'Confirm Effect?'}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              onRespond({ kind, yes: true });
            }}
            className="rounded bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => {
              onRespond({ kind, yes: false });
            }}
            className="rounded border border-white/20 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            No
          </button>
        </div>
      </section>
    );
  }

  const mmzAvailable = [0, 1, 2, 3, 4].filter((seq) => (prompt.fieldMask & (1 << seq)) === 0);
  const stzAvailable = [0, 1, 2, 3, 4].filter((seq) => (prompt.fieldMask & (1 << (seq + 8))) === 0);
  const useSzone = mmzAvailable.length === 0 && stzAvailable.length > 0;
  const zones = useSzone ? stzAvailable : mmzAvailable;
  const location = useSzone ? 0x08 : 0x04;
  const prefix = useSzone ? 'STZ' : 'MMZ';

  return (
    <section
      aria-label="Zone Selection"
      className="space-y-2 rounded-lg border border-cyan-400/60 bg-[#0b1022] p-3 text-slate-100"
    >
      <h2 className="text-sm font-semibold text-cyan-200">
        {useSzone ? 'Select Spell/Trap Zone' : 'Select Monster Zone'} (or click a glowing zone on
        the board)
      </h2>
      <div className="flex flex-wrap gap-2">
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
            className="rounded border border-cyan-400/50 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25"
          >
            {prefix} {seq + 1}
          </button>
        ))}
      </div>
    </section>
  );
}
