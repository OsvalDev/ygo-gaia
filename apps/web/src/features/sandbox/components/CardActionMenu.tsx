import type {
  BoardCardInstance,
  Card,
  CardPosition,
  SandboxState,
  ZoneRef,
} from '@ygo-gaia/deck-core';
import { findCardLocation, isMonsterZone } from '@ygo-gaia/deck-core';
import { useState } from 'react';

import { XyzOverlayPopover } from './XyzOverlayPopover.js';

export interface CardActionMenuProps {
  state: SandboxState;
  selectedCard: BoardCardInstance | null;
  cardIndex: ReadonlyMap<number, Card>;
  onClearSelection: () => void;
  onSetPosition: (instanceId: string, position: CardPosition) => void;
  onToggleOrientation: (instanceId: string) => void;
  onMoveCard: (instanceId: string, target: ZoneRef, position?: 'top' | 'bottom') => void;
  onAdjustCounter: (instanceId: string, counterName: string, delta: number) => void;
  onSetNote: (instanceId: string, note: string) => void;
  onAttachXyz: (materialInstanceId: string, hostInstanceId: string) => void;
  onDetachXyz: (hostInstanceId: string, materialInstanceId: string, target: ZoneRef) => void;
  onRemoveToken: (instanceId: string) => void;
}

/** Accessible action panel for the currently selected card (keyboard + pointer). */
export function CardActionMenu({
  state,
  selectedCard,
  cardIndex,
  onClearSelection,
  onSetPosition,
  onToggleOrientation,
  onMoveCard,
  onAdjustCounter,
  onSetNote,
  onAttachXyz,
  onDetachXyz,
  onRemoveToken,
}: CardActionMenuProps) {
  const [counterName, setCounterName] = useState('Counter');
  const [noteDraft, setNoteDraft] = useState('');
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);

  if (selectedCard !== null && selectedCard.instanceId !== lastSelectedId) {
    setLastSelectedId(selectedCard.instanceId);
    setNoteDraft(selectedCard.note);
  } else if (selectedCard === null && lastSelectedId !== null) {
    setLastSelectedId(null);
  }

  if (selectedCard === null) {
    return (
      <section
        aria-label="Selected card actions"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs text-[var(--text-muted)]"
      >
        Select any card on the board or in Hand to move it by keyboard, rotate (R), flip (F), add
        counters/notes, or manage Xyz materials.
      </section>
    );
  }

  const cardMeta = cardIndex.get(selectedCard.cardId);
  const name = selectedCard.isToken
    ? (selectedCard.tokenSpec?.name ?? 'Token')
    : (cardMeta?.name ?? `Card #${String(selectedCard.cardId)}`);
  const loc = findCardLocation(state, selectedCard.instanceId);
  const canHaveXyz = loc !== null && isMonsterZone(loc.ref) && !selectedCard.isToken;

  return (
    <section
      aria-label="Selected card actions"
      className="space-y-3 rounded-lg border border-[var(--accent)]/60 bg-[var(--surface-elevated)] p-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-semibold">Selected: {name}</span>{' '}
          <span className="text-[var(--text-muted)]">
            ({selectedCard.position}, {selectedCard.orientation})
          </span>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="rounded border border-[var(--border)] px-2 py-0.5 hover:bg-[var(--surface)]"
        >
          Deselect (Esc)
        </button>
      </div>

      {/* Position, orientation & quick send */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            onSetPosition(
              selectedCard.instanceId,
              selectedCard.position === 'attack' ? 'defense' : 'attack',
            );
          }}
          className="rounded border border-[var(--border)] px-2 py-1 font-medium hover:bg-[var(--surface)]"
        >
          Rotate ATK/DEF (R)
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleOrientation(selectedCard.instanceId);
          }}
          className="rounded border border-[var(--border)] px-2 py-1 font-medium hover:bg-[var(--surface)]"
        >
          Flip Face-Up/Down (F)
        </button>
        {selectedCard.isToken ? (
          <button
            type="button"
            onClick={() => {
              onRemoveToken(selectedCard.instanceId);
            }}
            className="rounded border border-red-500/50 px-2 py-1 font-medium text-red-600 dark:text-red-400"
          >
            Remove Token
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onMoveCard(selectedCard.instanceId, { zone: 'gy' });
              }}
              className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--surface)]"
            >
              Send to GY
            </button>
            <button
              type="button"
              onClick={() => {
                onMoveCard(selectedCard.instanceId, { zone: 'banished' });
              }}
              className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--surface)]"
            >
              Banish
            </button>
            <button
              type="button"
              onClick={() => {
                onMoveCard(selectedCard.instanceId, { zone: 'hand' });
              }}
              className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--surface)]"
            >
              To Hand
            </button>
            <button
              type="button"
              onClick={() => {
                onMoveCard(selectedCard.instanceId, { zone: 'mainDeck' }, 'top');
              }}
              className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--surface)]"
            >
              Deck Top
            </button>
            <button
              type="button"
              onClick={() => {
                onMoveCard(selectedCard.instanceId, { zone: 'mainDeck' }, 'bottom');
              }}
              className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--surface)]"
            >
              Deck Bottom
            </button>
            <button
              type="button"
              onClick={() => {
                onMoveCard(selectedCard.instanceId, { zone: 'extraDeck' });
              }}
              className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--surface)]"
            >
              Extra Deck
            </button>
          </>
        )}
      </div>

      {/* Counters & Notes */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor="sb-counter-name" className="font-medium">
              Counters:
            </label>
            <input
              id="sb-counter-name"
              type="text"
              value={counterName}
              onChange={(e) => {
                setCounterName(e.target.value);
              }}
              className="w-28 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5"
            />
            <button
              type="button"
              onClick={() => {
                onAdjustCounter(selectedCard.instanceId, counterName, 1);
              }}
              className="rounded border border-[var(--border)] px-2 py-0.5 font-medium"
            >
              +1 Counter
            </button>
            <button
              type="button"
              onClick={() => {
                onAdjustCounter(selectedCard.instanceId, counterName, -1);
              }}
              className="rounded border border-[var(--border)] px-2 py-0.5 font-medium"
            >
              -1 Counter
            </button>
          </div>
          {Object.keys(selectedCard.counters).length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {Object.entries(selectedCard.counters).map(([cName, cVal]) => (
                <span
                  key={cName}
                  className="rounded bg-emerald-600/20 px-1.5 py-0.5 text-[11px] font-medium"
                >
                  {cName}: {String(cVal)}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSetNote(selectedCard.instanceId, noteDraft);
          }}
          className="flex items-center gap-1.5"
        >
          <label htmlFor="sb-card-note" className="font-medium">
            Note:
          </label>
          <input
            id="sb-card-note"
            type="text"
            value={noteDraft}
            onChange={(e) => {
              setNoteDraft(e.target.value);
            }}
            placeholder="e.g. Negated, Target"
            className="flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5"
          />
          <button
            type="submit"
            className="rounded border border-[var(--border)] px-2 py-0.5 font-medium"
          >
            Save Note
          </button>
        </form>
      </div>

      {/* Xyz materials */}
      {canHaveXyz ? (
        <XyzOverlayPopover
          state={state}
          host={selectedCard}
          cardIndex={cardIndex}
          onAttach={(materialId) => {
            onAttachXyz(materialId, selectedCard.instanceId);
          }}
          onDetach={(materialId, target) => {
            onDetachXyz(selectedCard.instanceId, materialId, target);
          }}
        />
      ) : null}
    </section>
  );
}
