import { useDndContext, useDroppable } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { resolveDefaultZone, type Card, type DeckFormat, type DeckZone } from '@ygo-gaia/deck-core';
import type { ReactNode } from 'react';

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
  cardId: number;
  card: Card | undefined;
  format: DeckFormat;
  highlighted: boolean;
  selected: boolean;
  onAddCard: (card: Card, zone: DeckZone) => void;
  onSelectCard: (cardId: number) => void;
  onRemove: (zone: DeckZone, index: number, cardName?: string) => void;
  onMoveZone: (fromZone: DeckZone, index: number, toZone: DeckZone, cardName?: string) => void;
}

function SortableDeckCard({
  itemId,
  zone,
  index,
  cardId,
  card,
  format,
  highlighted,
  selected,
  onAddCard,
  onSelectCard,
  onRemove,
  onMoveZone,
}: SortableDeckCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: itemId,
  });

  const label = card?.name ?? `Unknown #${String(cardId)}`;
  const moveTargets: DeckZone[] =
    zone === 'side' ? [card === undefined ? 'main' : resolveDefaultZone(card)] : ['side'];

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
      className={`deck-zone-card group relative flex min-w-0 flex-col rounded-md border bg-[var(--surface)] p-1 text-xs ${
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

      <p className="deck-card-label mt-1 truncate text-[10px] font-medium" title={label}>
        {label}
      </p>

      <div className="deck-card-actions mt-1 flex flex-wrap items-center justify-between gap-1">
        <div
          role="group"
          aria-label={`${label} copy controls`}
          className="flex flex-wrap items-center justify-center gap-1"
        >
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
            aria-label={`Remove ${label} from ${zone}`}
            title={`Remove this copy of ${label} from ${zone}`}
            onClick={() => {
              onRemove(zone, index, card?.name);
            }}
            className="inline-flex min-h-6 min-w-6 items-center justify-center rounded border border-red-500/40 px-1 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            −
          </button>
        </div>
        {moveTargets.map((target) => (
          <button
            key={target}
            type="button"
            aria-label={`Move ${label} to ${target}`}
            onClick={() => {
              onMoveZone(zone, index, target, card?.name);
            }}
            title={`Move ${label} to ${target} deck`}
            data-short-label={target === 'main' ? 'M' : target === 'extra' ? 'E' : 'S'}
            className="inline-flex min-h-6 items-center justify-center rounded border border-[var(--border)] px-1 text-[9px] hover:border-[var(--accent)]"
          >
            {target === 'main' ? 'Main' : target === 'extra' ? 'Extra' : 'Side'}
          </button>
        ))}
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
  headerActions?: ReactNode;
  highlightedCardIds: ReadonlyArray<number>;
  selectedCardId: number | null;
  onAddCard: (card: Card, zone: DeckZone) => void;
  onSelectCard: (cardId: number) => void;
  onRemove: (zone: DeckZone, index: number, cardName?: string) => void;
  onMoveZone: (fromZone: DeckZone, index: number, toZone: DeckZone, cardName?: string) => void;
}

/** Droppable, sortable, keyboard-operable deck zone grid (`Main`, `Extra`, or `Side`). */
export function DeckZoneGrid({
  zone,
  title,
  limitLabel,
  cardIds,
  cardIndex,
  format,
  headerActions,
  highlightedCardIds,
  selectedCardId,
  onAddCard,
  onSelectCard,
  onRemove,
  onMoveZone,
}: DeckZoneGridProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `zone:${zone}` });
  const { active, over } = useDndContext();
  const entries = cardIds.map((cardId, index) => ({
    cardId,
    index,
    itemId: makeZoneItemId(zone, index, cardId),
  }));
  const activeId = active === null ? null : String(active.id);
  const isSearchDrag = activeId?.startsWith('search:') ?? false;
  const overId = over === null ? null : String(over.id);
  const overZone = overId?.startsWith('zone:')
    ? overId.slice(5)
    : (parseZoneItemId(overId ?? '')?.zone ?? null);
  const previewZone = isSearchDrag ? overZone : null;
  const previewCard = isSearchDrag
    ? (active?.data.current?.['card'] as Card | undefined)
    : undefined;
  const previewId = previewZone === zone ? activeId : null;
  const targetIndex = entries.findIndex((entry) => entry.itemId === overId);
  const previewIndex = targetIndex < 0 ? entries.length : targetIndex;
  const entriesWithPreview =
    previewId === null || previewCard === undefined
      ? entries
      : [
          ...entries.slice(0, previewIndex),
          { cardId: previewCard.id, index: -1, itemId: previewId },
          ...entries.slice(previewIndex),
        ];
  const itemsWithPreview = entriesWithPreview.map((entry) => entry.itemId);
  const highlightedSet = new Set(highlightedCardIds);
  const maxCount = zone === 'main' ? 60 : 15;
  const progress = Math.min((cardIds.length / maxCount) * 100, 100);
  const columnCount =
    zone === 'main' ? (cardIds.length > 55 ? 12 : cardIds.length > 50 ? 11 : 10) : 15;
  const gridStyle = {
    gridTemplateColumns: `repeat(${String(columnCount)}, minmax(0, 1fr))`,
  };
  const emptySlotCount = zone === 'main' ? 0 : Math.max(0, 15 - cardIds.length);

  return (
    <section
      aria-label={`${title} zone`}
      ref={setNodeRef}
      className={`deck-zone-panel rounded-xl border p-3 transition-colors ${
        isOver
          ? 'border-[var(--accent)] bg-[var(--surface)]'
          : 'border-[var(--border)] bg-[var(--surface-elevated)]'
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          {title} <span className="text-sm font-bold text-[#62d0a6]">{String(cardIds.length)}</span>
          <span className="text-xs font-normal text-[var(--text-muted)]"> / {limitLabel}</span>
        </h2>
        {headerActions}
      </div>
      <div aria-hidden="true" className="mb-3 h-1 overflow-hidden rounded-full bg-[var(--surface)]">
        <div
          className="h-full rounded-full bg-[#62d0a6] transition-[width]"
          style={{ width: `${String(progress)}%` }}
        />
      </div>

      <SortableContext items={itemsWithPreview} strategy={rectSortingStrategy}>
        {zone === 'main' && cardIds.length === 0 && previewId === null ? (
          <div className="deck-card-grid grid min-w-0 gap-2" style={gridStyle}>
            <p className="col-span-full rounded border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
              No cards in {title}. Add cards from search or drag them here.
            </p>
          </div>
        ) : (
          <div className="deck-card-grid grid min-w-0 gap-2" style={gridStyle}>
            {entriesWithPreview.map(({ cardId, index, itemId }) =>
              index < 0 ? (
                <div
                  key={itemId}
                  aria-hidden="true"
                  className="deck-card-drop-preview aspect-[59/86] min-w-0 rounded-md border-2 border-dashed border-[var(--accent)] bg-[var(--accent)]/10"
                />
              ) : (
                <SortableDeckCard
                  key={itemId}
                  itemId={itemId}
                  zone={zone}
                  index={index}
                  cardId={cardId}
                  card={cardIndex.get(cardId)}
                  format={format}
                  highlighted={highlightedSet.has(cardId)}
                  selected={selectedCardId === cardId}
                  onAddCard={onAddCard}
                  onSelectCard={onSelectCard}
                  onRemove={onRemove}
                  onMoveZone={onMoveZone}
                />
              ),
            )}
            {zone !== 'main'
              ? Array.from({ length: emptySlotCount }, (_, index) => (
                  <div
                    key={`empty:${String(index)}`}
                    aria-label={`Empty slot ${String(cardIds.length + index + 1)} in ${title}`}
                    className="aspect-[70/100] min-w-0 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)]/40"
                  />
                ))
              : null}
          </div>
        )}
      </SortableContext>
    </section>
  );
}
