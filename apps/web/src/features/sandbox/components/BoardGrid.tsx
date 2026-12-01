import { useDroppable } from '@dnd-kit/core';
import type {
  BoardCardInstance,
  Card,
  DeckFormat,
  EmzIndex,
  MmzIndex,
  PileZoneId,
  SandboxState,
  StzIndex,
  ZoneRef,
} from '@ygo-gaia/deck-core';

import { BoardCard } from './BoardCard.js';
import { BoardZoneSlot, serializeZoneRef } from './BoardZoneSlot.js';

export interface BoardGridProps {
  state: SandboxState;
  cardIndex: ReadonlyMap<number, Card>;
  format: DeckFormat;
  selectedInstanceId: string | null;
  onSelectCard: (instanceId: string) => void;
  onPlaceSelected: (target: ZoneRef) => void;
  onOpenPile: (pile: PileZoneId) => void;
  onDraw: (count: 1 | 5 | 6) => void;
  onShuffle: () => void;
  onMill: () => void;
  onOpenTokenDialog: () => void;
}

interface PileSlotProps {
  pile: 'gy' | 'banished' | 'mainDeck' | 'extraDeck';
  label: string;
  cards: ReadonlyArray<BoardCardInstance>;
  selectedInstanceId: string | null;
  onPlaceSelected: (target: ZoneRef) => void;
  onOpenPile: (pile: PileZoneId) => void;
}

function PileSlot({
  pile,
  label,
  cards,
  selectedInstanceId,
  onPlaceSelected,
  onOpenPile,
}: PileSlotProps) {
  const zoneRef: ZoneRef = { zone: pile };
  const { setNodeRef, isOver } = useDroppable({ id: serializeZoneRef(zoneRef) });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[112px] flex-col items-center justify-between rounded-md border p-1.5 ${
        isOver
          ? 'border-[var(--accent)] bg-[var(--accent)]/10'
          : 'border-[var(--border)] bg-[var(--surface-elevated)]'
      }`}
    >
      <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase">{label}</span>
      <span className="text-lg font-bold">{String(cards.length)}</span>
      <div className="flex flex-wrap justify-center gap-1">
        <button
          type="button"
          onClick={() => {
            onOpenPile(pile);
          }}
          className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-medium hover:bg-[var(--surface)]"
        >
          View
        </button>
        {selectedInstanceId !== null ? (
          <button
            type="button"
            onClick={() => {
              onPlaceSelected(zoneRef);
            }}
            className="rounded border border-[var(--accent)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]"
          >
            Send
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Standard Yu-Gi-Oh! 7-column Sandbox board layout + Hand zone. */
export function BoardGrid({
  state,
  cardIndex,
  format,
  selectedInstanceId,
  onSelectCard,
  onPlaceSelected,
  onOpenPile,
  onDraw,
  onShuffle,
  onMill,
  onOpenTokenDialog,
}: BoardGridProps) {
  const { setNodeRef: setHandDropRef, isOver: isHandOver } = useDroppable({
    id: serializeZoneRef({ zone: 'hand' }),
  });

  return (
    <div className="space-y-3">
      {/* Main board grid */}
      <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
        <div className="min-w-[640px] space-y-2">
          {/* Row 1: Extra Monster Zones aligned over MMZ 2 & 4 */}
          <div className="grid grid-cols-7 gap-2">
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={onOpenTokenDialog}
                className="rounded border border-[var(--border)] px-2 py-1 text-xs font-medium hover:bg-[var(--surface)]"
              >
                + Token
              </button>
            </div>
            <div />
            <BoardZoneSlot
              zoneRef={{ zone: 'emz', index: 0 as EmzIndex }}
              label="EMZ 1"
              card={state.emz[0]}
              cardIndex={cardIndex}
              format={format}
              selectedInstanceId={selectedInstanceId}
              onSelectCard={onSelectCard}
              onPlaceSelected={onPlaceSelected}
            />
            <div />
            <BoardZoneSlot
              zoneRef={{ zone: 'emz', index: 1 as EmzIndex }}
              label="EMZ 2"
              card={state.emz[1]}
              cardIndex={cardIndex}
              format={format}
              selectedInstanceId={selectedInstanceId}
              onSelectCard={onSelectCard}
              onPlaceSelected={onPlaceSelected}
            />
            <div />
            <PileSlot
              pile="banished"
              label="Banished"
              cards={state.banished}
              selectedInstanceId={selectedInstanceId}
              onPlaceSelected={onPlaceSelected}
              onOpenPile={onOpenPile}
            />
          </div>

          {/* Row 2: Field | MMZ 1..5 | GY */}
          <div className="grid grid-cols-7 gap-2">
            <BoardZoneSlot
              zoneRef={{ zone: 'field' }}
              label="Field"
              card={state.field}
              cardIndex={cardIndex}
              format={format}
              selectedInstanceId={selectedInstanceId}
              onSelectCard={onSelectCard}
              onPlaceSelected={onPlaceSelected}
            />
            {state.mmz.map((card, idx) => (
              <BoardZoneSlot
                key={`mmz-${String(idx)}`}
                zoneRef={{ zone: 'mmz', index: idx as MmzIndex }}
                label={`MMZ ${String(idx + 1)}`}
                card={card}
                cardIndex={cardIndex}
                format={format}
                selectedInstanceId={selectedInstanceId}
                onSelectCard={onSelectCard}
                onPlaceSelected={onPlaceSelected}
              />
            ))}
            <PileSlot
              pile="gy"
              label="Graveyard"
              cards={state.gy}
              selectedInstanceId={selectedInstanceId}
              onPlaceSelected={onPlaceSelected}
              onOpenPile={onOpenPile}
            />
          </div>

          {/* Row 3: Extra Deck | STZ 1..5 | Main Deck */}
          <div className="grid grid-cols-7 gap-2">
            <PileSlot
              pile="extraDeck"
              label="Extra Deck"
              cards={state.extraDeck}
              selectedInstanceId={selectedInstanceId}
              onPlaceSelected={onPlaceSelected}
              onOpenPile={onOpenPile}
            />
            {state.stz.map((card, idx) => (
              <BoardZoneSlot
                key={`stz-${String(idx)}`}
                zoneRef={{ zone: 'stz', index: idx as StzIndex }}
                label={`STZ ${String(idx + 1)}`}
                card={card}
                cardIndex={cardIndex}
                format={format}
                selectedInstanceId={selectedInstanceId}
                onSelectCard={onSelectCard}
                onPlaceSelected={onPlaceSelected}
              />
            ))}
            <PileSlot
              pile="mainDeck"
              label="Main Deck"
              cards={state.mainDeck}
              selectedInstanceId={selectedInstanceId}
              onPlaceSelected={onPlaceSelected}
              onOpenPile={onOpenPile}
            />
          </div>
        </div>
      </div>

      {/* Deck quick actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onDraw(1);
          }}
          disabled={state.mainDeck.length === 0}
          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] disabled:opacity-50"
        >
          Draw 1 (D)
        </button>
        <button
          type="button"
          onClick={() => {
            onDraw(5);
          }}
          disabled={state.mainDeck.length === 0}
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        >
          Draw 5
        </button>
        <button
          type="button"
          onClick={() => {
            onDraw(6);
          }}
          disabled={state.mainDeck.length === 0}
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        >
          Draw 6
        </button>
        <button
          type="button"
          onClick={onShuffle}
          disabled={state.mainDeck.length < 2}
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        >
          Shuffle Deck
        </button>
        <button
          type="button"
          onClick={onMill}
          disabled={state.mainDeck.length === 0}
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        >
          Mill Top
        </button>
      </div>

      {/* Hand */}
      <section
        ref={setHandDropRef}
        aria-label="Hand"
        className={`rounded-lg border p-3 ${
          isHandOver
            ? 'border-[var(--accent)] bg-[var(--accent)]/10'
            : 'border-[var(--border)] bg-[var(--surface-elevated)]'
        }`}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Hand ({String(state.hand.length)})
          </h2>
          {selectedInstanceId !== null ? (
            <button
              type="button"
              onClick={() => {
                onPlaceSelected({ zone: 'hand' });
              }}
              className="rounded border border-[var(--accent)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
            >
              Return selected to Hand
            </button>
          ) : null}
        </div>
        {state.hand.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Hand is empty. Click Draw 1 / Draw 5 or press D.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {state.hand.map((card) => (
              <BoardCard
                key={card.instanceId}
                instance={card}
                card={cardIndex.get(card.cardId)}
                format={format}
                isSelected={selectedInstanceId === card.instanceId}
                onSelect={onSelectCard}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
