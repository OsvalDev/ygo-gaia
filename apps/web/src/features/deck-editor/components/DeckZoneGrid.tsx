import { useDroppable } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card, DeckFormat, DeckZone } from '@ygo-gaia/deck-core';

import { CardTileVisual } from '../../../components/CardTile.js';
import { resolveAssetUrl } from '../../card-search/index.js';

export function makeZoneItemId(zone: DeckZone, index: number, cardId: number): string {
  return `${zone}:${String(index)}:${String(cardId)}`;
}

export function parseZoneItemId(
  rawId: string,
): { zone: DeckZone; index: number; cardId: number } | null {
  const parts = rawId.split(':');
  if (parts.length !== 3) {
    return null;
  }
  const zone = parts[0];
  const index = Number(parts[1]);
  const cardId = Number(parts[2]);
  if (
    (zone !== 'main' && zone !== 'extra' && zone !== 'side') ||
    !Number.isInteger(index) ||
    !Number.isInteger(cardId)
  ) {
    return null;
  }
  return { zone, index, cardId };
}

interface SortableDeckCardProps {
  itemId: string;
  zone: DeckZone;
  index: number;
  totalInZone: number;
  cardId: number;
  card: Card | undefined;
  format: DeckFormat;
  highlighted: boolean;
  selected: boolean;
  onAddCard: (card: Card, zone: DeckZone) => void;
  onSelectCard: (cardId: number) => void;
  onRemove: (zone: DeckZone, index: number, cardName?: string) => void;
  onMoveZone: (fromZone: DeckZone, index: number, toZone: DeckZone, cardName?: string) => void;
  onReorder: (zone: DeckZone, fromIndex: number, toIndex: number, cardName?: string) => void;
}

function SortableDeckCard({
  itemId,
  zone,
  index,
  totalInZone,
  cardId,
  card,
  format,
  highlighted,
  selected,
  onAddCard,
  onSelectCard,
  onRemove,
  onMoveZone,
  onReorder,
}: SortableDeckCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: itemId,
  });

  const label = card?.name ?? `Unknown #${String(cardId)}`;
  const moveTargets: DeckZone[] =
    zone === 'side' ? ['main', 'extra'] : zone === 'main' ? ['side'] : ['side'];

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onRemove(zone, index, card?.name);
      }}
      className={`group relative flex flex-col rounded-md border bg-[var(--surface)] p-1 text-xs ${
        highlighted
          ? 'border-red-500 ring-2 ring-red-500'
          : selected
            ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
            : 'border-[var(--border)] hover:border-[var(--accent)]'
      } ${isDragging ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`View details for ${label} in ${zone}`}
        aria-pressed={selected}
        onClick={() => {
          onSelectCard(cardId);
        }}
        className="relative block w-full cursor-grab text-left active:cursor-grabbing"
      >
        <CardTileVisual
          cardId={cardId}
          card={card}
          format={format}
          imageUrl={
            card?.image.small !== null && card?.image.small !== undefined
              ? resolveAssetUrl(card.image.small)
              : null
          }
          showTitle={false}
        />
      </button>

      <p className="mt-1 truncate text-[10px] font-medium" title={label}>
        {label}
      </p>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
        {card !== undefined ? (
          <button
            type="button"
            aria-label={`Add another ${label} to ${zone}`}
            title={`Add another copy of ${label} to ${zone}`}
            onClick={() => {
              onAddCard(card, zone);
            }}
            className="inline-flex min-h-6 min-w-6 items-center justify-center rounded border border-[var(--border)] px-1 text-xs font-semibold hover:border-[var(--accent)]"
          >
            +
          </button>
        ) : null}
        <button
          type="button"
          disabled={index === 0}
          aria-label={`Move ${label} earlier in ${zone}`}
          onClick={() => {
            onReorder(zone, index, index - 1, card?.name);
          }}
          className="inline-flex min-h-6 min-w-6 items-center justify-center rounded border border-[var(--border)] px-1 text-xs disabled:opacity-40"
        >
          ←
        </button>
        <button
          type="button"
          disabled={index >= totalInZone - 1}
          aria-label={`Move ${label} later in ${zone}`}
          onClick={() => {
            onReorder(zone, index, index + 1, card?.name);
          }}
          className="inline-flex min-h-6 min-w-6 items-center justify-center rounded border border-[var(--border)] px-1 text-xs disabled:opacity-40"
        >
          →
        </button>
        {moveTargets.map((target) => (
          <button
            key={target}
            type="button"
            aria-label={`Move ${label} to ${target}`}
            onClick={() => {
              onMoveZone(zone, index, target, card?.name);
            }}
            title={`Move ${label} to ${target} deck`}
            className="inline-flex min-h-6 items-center justify-center rounded border border-[var(--border)] px-1 text-[9px] hover:border-[var(--accent)]"
          >
            To {target}
          </button>
        ))}
        <button
          type="button"
          aria-label={`Remove ${label} from ${zone}`}
          title={`Remove this copy of ${label} from ${zone}`}
          onClick={() => {
            onRemove(zone, index, card?.name);
          }}
          className="inline-flex min-h-6 min-w-6 items-center justify-center rounded border border-red-500/40 px-1 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
        >
          ×
        </button>
      </div>
    </div>
  );
}

export interface DeckZoneGridProps {
  zone: DeckZone;
  title: string;
  limitLabel: string;
  cardIds: ReadonlyArray<number>;
  cardIndex: ReadonlyMap<number, Card>;
  format: DeckFormat;
  highlightedCardIds: ReadonlyArray<number>;
  selectedCardId: number | null;
  onAddCard: (card: Card, zone: DeckZone) => void;
  onSelectCard: (cardId: number) => void;
  onRemove: (zone: DeckZone, index: number, cardName?: string) => void;
  onMoveZone: (fromZone: DeckZone, index: number, toZone: DeckZone, cardName?: string) => void;
  onReorder: (zone: DeckZone, fromIndex: number, toIndex: number, cardName?: string) => void;
}

/** Droppable, sortable, keyboard-operable deck zone grid (`Main`, `Extra`, or `Side`). */
export function DeckZoneGrid({
  zone,
  title,
  limitLabel,
  cardIds,
  cardIndex,
  format,
  highlightedCardIds,
  selectedCardId,
  onAddCard,
  onSelectCard,
  onRemove,
  onMoveZone,
  onReorder,
}: DeckZoneGridProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `zone:${zone}` });
  const itemIds = cardIds.map((cardId, idx) => makeZoneItemId(zone, idx, cardId));
  const highlightedSet = new Set(highlightedCardIds);
  const maxCount = zone === 'main' ? 60 : 15;
  const progress = Math.min((cardIds.length / maxCount) * 100, 100);

  return (
    <section
      aria-label={`${title} zone`}
      ref={setNodeRef}
      className={`rounded-xl border p-3 transition-colors ${
        isOver
          ? 'border-[var(--accent)] bg-[var(--surface)]'
          : 'border-[var(--border)] bg-[var(--surface-elevated)]'
      }`}
    >
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold">
          {title} <span className="text-sm font-bold text-[#62d0a6]">{String(cardIds.length)}</span>
          <span className="text-xs font-normal text-[var(--text-muted)]"> / {limitLabel}</span>
        </h2>
      </div>
      <div aria-hidden="true" className="mb-3 h-1 overflow-hidden rounded-full bg-[var(--surface)]">
        <div
          className="h-full rounded-full bg-[#62d0a6] transition-[width]"
          style={{ width: `${String(progress)}%` }}
        />
      </div>

      {cardIds.length === 0 ? (
        <p className="rounded border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
          No cards in {title}. Add cards from search or drag them here.
        </p>
      ) : (
        <SortableContext items={itemIds} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-2">
            {cardIds.map((cardId, index) => {
              const itemId = itemIds[index] ?? makeZoneItemId(zone, index, cardId);
              return (
                <SortableDeckCard
                  key={itemId}
                  itemId={itemId}
                  zone={zone}
                  index={index}
                  totalInZone={cardIds.length}
                  cardId={cardId}
                  card={cardIndex.get(cardId)}
                  format={format}
                  highlighted={highlightedSet.has(cardId)}
                  selected={selectedCardId === cardId}
                  onAddCard={onAddCard}
                  onSelectCard={onSelectCard}
                  onRemove={onRemove}
                  onMoveZone={onMoveZone}
                  onReorder={onReorder}
                />
              );
            })}
          </div>
        </SortableContext>
      )}
    </section>
  );
}
