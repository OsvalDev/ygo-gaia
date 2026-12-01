import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import {
  canRedo,
  canUndo,
  findCardLocation,
  type Card,
  type Deck,
  type PileZoneId,
  type ZoneRef,
} from '@ygo-gaia/deck-core';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { BoardGrid } from './components/BoardGrid.js';
import { parseZoneRefId } from './components/BoardZoneSlot.js';
import { CardActionMenu } from './components/CardActionMenu.js';
import { DuelUtilitiesBar } from './components/DuelUtilitiesBar.js';
import { PileInspectorDialog } from './components/PileInspectorDialog.js';
import { SnapshotReplayBar } from './components/SnapshotReplayBar.js';
import { TokenDialog } from './components/TokenDialog.js';
import { useSandboxStore } from './store.js';

export interface SandboxPanelProps {
  deck: Deck;
  cardIndex: ReadonlyMap<number, Card>;
  onAnnounce?: (message: string) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/** Lazy-loaded manual, rules-free Sandbox board panel inside `/deck`. */
export function SandboxPanel({ deck, cardIndex, onAnnounce }: SandboxPanelProps) {
  const history = useSandboxStore((s) => s.history);
  const selectedInstanceId = useSandboxStore((s) => s.selectedInstanceId);
  const records = useSandboxStore((s) => s.records);
  const activeReplay = useSandboxStore((s) => s.activeReplay);
  const replayIndex = useSandboxStore((s) => s.replayIndex);
  const isReplayPlaying = useSandboxStore((s) => s.isReplayPlaying);
  const announcement = useSandboxStore((s) => s.announcement);
  const importError = useSandboxStore((s) => s.importError);

  const initForDeck = useSandboxStore((s) => s.initForDeck);
  const dispatch = useSandboxStore((s) => s.dispatch);
  const undo = useSandboxStore((s) => s.undo);
  const redo = useSandboxStore((s) => s.redo);
  const selectCard = useSandboxStore((s) => s.selectCard);
  const loadRecords = useSandboxStore((s) => s.loadRecords);
  const saveSnapshot = useSandboxStore((s) => s.saveSnapshot);
  const saveReplay = useSandboxStore((s) => s.saveReplay);
  const loadSnapshot = useSandboxStore((s) => s.loadSnapshot);
  const deleteRecord = useSandboxStore((s) => s.deleteRecord);
  const importRecordJson = useSandboxStore((s) => s.importRecordJson);
  const startReplay = useSandboxStore((s) => s.startReplay);
  const stepReplay = useSandboxStore((s) => s.stepReplay);
  const toggleReplayPlaying = useSandboxStore((s) => s.toggleReplayPlaying);
  const exitReplay = useSandboxStore((s) => s.exitReplay);

  const [openPile, setOpenPile] = useState<PileZoneId | null>(null);
  const [tokenDialogOpen, setTokenDialogOpen] = useState(false);

  useEffect(() => {
    initForDeck(deck);
    void loadRecords(deck.id);
  }, [deck, initForDeck, loadRecords]);

  useEffect(() => {
    if (announcement !== '' && onAnnounce !== undefined) {
      onAnnounce(announcement);
    }
  }, [announcement, onAnnounce]);

  useEffect(() => {
    if (!isReplayPlaying || activeReplay === null) {
      return;
    }
    const timer = window.setInterval(() => {
      stepReplay(1);
    }, 800);
    return () => {
      window.clearInterval(timer);
    };
  }, [activeReplay, isReplayPlaying, stepReplay]);

  const state = history?.present ?? null;

  const selectedCard = useMemo(() => {
    if (state === null || selectedInstanceId === null) {
      return null;
    }
    return findCardLocation(state, selectedInstanceId)?.card ?? null;
  }, [selectedInstanceId, state]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) {
        return;
      }
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
        return;
      }
      if (
        (mod && event.key.toLowerCase() === 'z' && event.shiftKey) ||
        (mod && event.key.toLowerCase() === 'y')
      ) {
        event.preventDefault();
        redo();
        return;
      }
      if (mod || event.altKey) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        selectCard(null);
      } else if (key === 'd') {
        event.preventDefault();
        dispatch({ type: 'draw', count: 1 }, 'Drew 1 card.');
      } else if (key === 'r' && selectedCard !== null) {
        event.preventDefault();
        const nextPos = selectedCard.position === 'attack' ? 'defense' : 'attack';
        dispatch(
          { type: 'setPosition', instanceId: selectedCard.instanceId, position: nextPos },
          `Rotated card to ${nextPos}.`,
        );
      } else if (key === 'f' && selectedCard !== null) {
        event.preventDefault();
        dispatch(
          { type: 'toggleOrientation', instanceId: selectedCard.instanceId },
          'Flipped card orientation.',
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dispatch, redo, selectCard, selectedCard, undo]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over === null) {
        return;
      }
      const activeId = String(active.id);
      if (!activeId.startsWith('sb-card:')) {
        return;
      }
      const instanceId = activeId.slice(8);
      const target = parseZoneRefId(String(over.id));
      if (target === null) {
        return;
      }
      dispatch({ type: 'moveCard', instanceId, target }, `Moved card to ${target.zone}.`);
      selectCard(null);
    },
    [dispatch, selectCard],
  );

  const handlePlaceSelected = useCallback(
    (target: ZoneRef) => {
      if (selectedInstanceId === null) {
        return;
      }
      dispatch(
        { type: 'moveCard', instanceId: selectedInstanceId, target },
        `Moved selected card to ${target.zone}.`,
      );
      selectCard(null);
    },
    [dispatch, selectCard, selectedInstanceId],
  );

  if (state === null || history === null) {
    return <p role="status">Initializing sandbox…</p>;
  }

  return (
    <div className="space-y-3" aria-label="Sandbox board">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs">
        <span className="font-semibold">
          Sandbox — {deck.name} ({String(state.mainDeck.length)} Main ·{' '}
          {String(state.extraDeck.length)} Extra)
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={!canUndo(history) || activeReplay !== null}
            onClick={undo}
            className="rounded border border-[var(--border)] px-2.5 py-1 font-medium disabled:opacity-50"
          >
            Undo (Ctrl+Z)
          </button>
          <button
            type="button"
            disabled={!canRedo(history) || activeReplay !== null}
            onClick={redo}
            className="rounded border border-[var(--border)] px-2.5 py-1 font-medium disabled:opacity-50"
          >
            Redo (Ctrl+Y)
          </button>
          <button
            type="button"
            disabled={activeReplay !== null}
            onClick={() => {
              dispatch({ type: 'reset' }, 'Reset sandbox board.');
            }}
            className="rounded border border-[var(--border)] px-2.5 py-1 font-medium disabled:opacity-50"
          >
            Reset Board
          </button>
        </div>
      </div>

      <DuelUtilitiesBar
        utilities={state.utilities}
        disabled={activeReplay !== null}
        onAdjustLp={(delta) => {
          dispatch({ type: 'adjustLp', delta }, `Adjusted LP by ${String(delta)}.`);
        }}
        onSetLp={(lp) => {
          dispatch({ type: 'setLp', lp }, `Set LP to ${String(lp)}.`);
        }}
        onHalveLp={() => {
          dispatch({ type: 'halveLp' }, 'Halved LP.');
        }}
        onFlipCoin={() => {
          dispatch({ type: 'flipCoin' }, 'Flipped coin.');
        }}
        onRollDie={() => {
          dispatch({ type: 'rollDie' }, 'Rolled d6.');
        }}
        onSetPhase={(phase) => {
          dispatch({ type: 'setPhase', phase }, `Phase set to ${phase}.`);
        }}
        onNextTurn={() => {
          dispatch({ type: 'nextTurn' }, `Advanced to Turn ${String(state.utilities.turn + 1)}.`);
        }}
      />

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <BoardGrid
          state={state}
          cardIndex={cardIndex}
          format={deck.format}
          selectedInstanceId={selectedInstanceId}
          onSelectCard={(id) => {
            selectCard(selectedInstanceId === id ? null : id);
          }}
          onPlaceSelected={handlePlaceSelected}
          onOpenPile={(pile) => {
            setOpenPile(pile);
          }}
          onDraw={(count) => {
            dispatch({ type: 'draw', count }, `Drew ${String(count)} card(s).`);
          }}
          onShuffle={() => {
            dispatch({ type: 'shuffleMainDeck' }, 'Shuffled Main Deck.');
          }}
          onMill={() => {
            dispatch({ type: 'millTop' }, 'Milled top card to Graveyard.');
          }}
          onOpenTokenDialog={() => {
            setTokenDialogOpen(true);
          }}
        />
      </DndContext>

      <CardActionMenu
        state={state}
        selectedCard={selectedCard}
        cardIndex={cardIndex}
        onClearSelection={() => {
          selectCard(null);
        }}
        onSetPosition={(instanceId, position) => {
          dispatch({ type: 'setPosition', instanceId, position }, `Set card to ${position}.`);
        }}
        onToggleOrientation={(instanceId) => {
          dispatch({ type: 'toggleOrientation', instanceId }, 'Flipped card orientation.');
        }}
        onMoveCard={(instanceId, target, position) => {
          dispatch(
            {
              type: 'moveCard',
              instanceId,
              target,
              ...(position !== undefined ? { position } : {}),
            },
            `Moved card to ${target.zone}.`,
          );
          selectCard(null);
        }}
        onAdjustCounter={(instanceId, counterName, delta) => {
          dispatch(
            { type: 'adjustCounter', instanceId, counterName, delta },
            `Adjusted ${counterName} counter.`,
          );
        }}
        onSetNote={(instanceId, note) => {
          dispatch({ type: 'setNote', instanceId, note }, 'Updated card note.');
        }}
        onAttachXyz={(materialInstanceId, hostInstanceId) => {
          dispatch(
            { type: 'attachXyzMaterial', materialInstanceId, hostInstanceId },
            'Attached Xyz material.',
          );
        }}
        onDetachXyz={(hostInstanceId, materialInstanceId, target) => {
          dispatch(
            { type: 'detachXyzMaterial', hostInstanceId, materialInstanceId, target },
            `Detached Xyz material to ${target.zone}.`,
          );
        }}
        onRemoveToken={(instanceId) => {
          dispatch({ type: 'removeToken', instanceId }, 'Removed token.');
          selectCard(null);
        }}
      />

      <SnapshotReplayBar
        records={records}
        activeReplay={activeReplay}
        replayIndex={replayIndex}
        isReplayPlaying={isReplayPlaying}
        importError={importError}
        onSaveSnapshot={(name) => {
          void saveSnapshot(name);
        }}
        onSaveReplay={(name) => {
          void saveReplay(name);
        }}
        onLoadSnapshot={loadSnapshot}
        onStartReplay={startReplay}
        onStepReplay={stepReplay}
        onToggleReplayPlay={toggleReplayPlaying}
        onExitReplay={exitReplay}
        onDeleteRecord={(id) => {
          void deleteRecord(id);
        }}
        onImportJson={(raw) => {
          void importRecordJson(raw, deck.id);
        }}
      />

      <PileInspectorDialog
        pile={openPile}
        state={state}
        cardIndex={cardIndex}
        onClose={() => {
          setOpenPile(null);
        }}
        onMoveCard={(instanceId, target, position) => {
          dispatch(
            {
              type: 'moveCard',
              instanceId,
              target,
              ...(position !== undefined ? { position } : {}),
            },
            `Moved card to ${target.zone}.`,
          );
        }}
      />

      <TokenDialog
        open={tokenDialogOpen}
        state={state}
        onOpenChange={setTokenDialogOpen}
        onSpawnToken={(target, spec) => {
          dispatch({ type: 'spawnToken', target, spec }, `Spawned token ${spec.name}.`);
        }}
      />
    </div>
  );
}
