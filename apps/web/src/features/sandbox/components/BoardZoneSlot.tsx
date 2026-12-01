import { useDroppable } from '@dnd-kit/core';
import type { BoardCardInstance, Card, DeckFormat, ZoneRef } from '@ygo-gaia/deck-core';

import { BoardCard } from './BoardCard.js';

export function serializeZoneRef(ref: ZoneRef): string {
  if ('index' in ref) {
    return `sb-zone:${ref.zone}:${String(ref.index)}`;
  }
  return `sb-zone:${ref.zone}`;
}

export function parseZoneRefId(id: string): ZoneRef | null {
  if (!id.startsWith('sb-zone:')) {
    return null;
  }
  const parts = id.slice(8).split(':');
  const zone = parts[0];
  if (
    zone === 'field' ||
    zone === 'gy' ||
    zone === 'banished' ||
    zone === 'mainDeck' ||
    zone === 'extraDeck' ||
    zone === 'hand'
  ) {
    return { zone };
  }
  const idx = Number(parts[1]);
  if (!Number.isInteger(idx)) {
    return null;
  }
  if (zone === 'mmz' && idx >= 0 && idx <= 4) {
    return { zone: 'mmz', index: idx as 0 | 1 | 2 | 3 | 4 };
  }
  if (zone === 'stz' && idx >= 0 && idx <= 4) {
    return { zone: 'stz', index: idx as 0 | 1 | 2 | 3 | 4 };
  }
  if (zone === 'emz' && idx >= 0 && idx <= 1) {
    return { zone: 'emz', index: idx as 0 | 1 };
  }
  return null;
}

export interface BoardZoneSlotProps {
  zoneRef: ZoneRef;
  label: string;
  card: BoardCardInstance | null;
  cardIndex: ReadonlyMap<number, Card>;
  format: DeckFormat;
  selectedInstanceId: string | null;
  onSelectCard: (instanceId: string) => void;
  onPlaceSelected: (target: ZoneRef) => void;
}

/** Single-card droppable zone slot (MMZ, STZ, EMZ, or Field Zone). */
export function BoardZoneSlot({
  zoneRef,
  label,
  card,
  cardIndex,
  format,
  selectedInstanceId,
  onSelectCard,
  onPlaceSelected,
}: BoardZoneSlotProps) {
  const dropId = serializeZoneRef(zoneRef);
  const { setNodeRef, isOver } = useDroppable({ id: dropId });
  const canPlaceHere =
    selectedInstanceId !== null && (card === null || card.instanceId !== selectedInstanceId);

  return (
    <div
      ref={setNodeRef}
      aria-label={label}
      className={`flex min-h-[112px] flex-col items-center justify-between rounded-md border p-1.5 transition ${
        isOver
          ? 'border-[var(--accent)] bg-[var(--accent)]/10'
          : canPlaceHere
            ? 'border-dashed border-[var(--accent)]/70 bg-[var(--surface)]'
            : 'border-[var(--border)] bg-[var(--surface)]'
      }`}
    >
      <span className="text-[10px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">
        {label}
      </span>

      {card !== null ? (
        <BoardCard
          instance={card}
          card={cardIndex.get(card.cardId)}
          format={format}
          isSelected={selectedInstanceId === card.instanceId}
          onSelect={onSelectCard}
          compact
        />
      ) : canPlaceHere ? (
        <button
          type="button"
          onClick={() => {
            onPlaceSelected(zoneRef);
          }}
          className="my-auto rounded border border-[var(--accent)] px-2 py-1 text-[10px] font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-text)]"
        >
          Place here
        </button>
      ) : (
        <span className="my-auto text-[10px] text-[var(--text-muted)]">Empty</span>
      )}
    </div>
  );
}
