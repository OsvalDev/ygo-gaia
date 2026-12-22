import { useDraggable } from '@dnd-kit/core';
import type { Card, DeckFormat } from '@ygo-gaia/deck-core';
import { type RefObject } from 'react';

import { BanlistBadge } from '../../../components/BanlistBadge.js';
import { resolveAssetUrl } from '../../card-search/index.js';

export interface DeckSearchSidebarProps {
  query: string;
  onQueryChange: (next: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  results: ReadonlyArray<Card>;
  deckCardCounts: ReadonlyMap<number, number>;
  selectedCardId: number | null;
  format: DeckFormat;
  isCatalogLoading: boolean;
  onAddCard: (card: Card) => void;
  onSelectCard: (cardId: number) => void;
}

function DraggableSearchRow({
  card,
  format,
  inDeckCount,
  selected,
  onAddCard,
  onSelectCard,
}: {
  card: Card;
  format: DeckFormat;
  inDeckCount: number;
  selected: boolean;
  onAddCard: (card: Card) => void;
  onSelectCard: (cardId: number) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `search:${String(card.id)}`,
    data: { card },
  });

  return (
    <li
      ref={setNodeRef}
      onContextMenu={(event) => {
        event.preventDefault();
        onAddCard(card);
      }}
      className={`min-w-0 ${isDragging ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`View details for ${card.name}`}
        aria-pressed={selected}
        onClick={() => {
          onSelectCard(card.id);
        }}
        className={`block w-full cursor-grab overflow-hidden rounded-md border bg-[var(--surface)] text-left active:cursor-grabbing ${
          selected ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'
        }`}
      >
        <div className="relative">
          {card.image.small !== null ? (
            <img
              src={resolveAssetUrl(card.image.small)}
              alt=""
              loading="lazy"
              className="aspect-[59/86] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[59/86] w-full items-center justify-center border-b border-[var(--border)] bg-[var(--surface-elevated)] p-2 text-center text-[10px] text-[var(--text-muted)]">
              {card.name}
            </div>
          )}
          <BanlistBadge status={card.banlist[format]} className="absolute top-1 left-1" />
          {inDeckCount > 0 ? (
            <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              ×{String(inDeckCount)}
            </span>
          ) : null}
        </div>
        <div className="min-h-11 px-1.5 py-1">
          <p className="line-clamp-2 text-[10px] leading-3 font-semibold" title={card.name}>
            {card.name}
          </p>
          <p className="truncate text-[9px] text-[var(--text-muted)]">{card.frameType}</p>
        </div>
      </button>

      <button
        type="button"
        aria-label={`Add ${card.name} to deck`}
        onClick={() => {
          onAddCard(card);
        }}
        className="mt-1 min-h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-1 py-1 text-[10px] font-medium hover:border-[var(--accent)]"
      >
        + Add
      </button>
      <span className="block truncate text-center text-[10px] text-[var(--text-muted)]">
        In deck: {String(inDeckCount)}
      </span>
    </li>
  );
}

/** Compact card search sidebar for adding or dragging cards into the deck editor. */
export function DeckSearchSidebar({
  query,
  onQueryChange,
  searchInputRef,
  results,
  deckCardCounts,
  selectedCardId,
  format,
  isCatalogLoading,
  onAddCard,
  onSelectCard,
}: DeckSearchSidebarProps) {
  const visible = results.slice(0, 60);

  return (
    <aside
      aria-label="Card search for deck"
      className="deck-search-sidebar flex max-h-[calc(100vh-6rem)] min-h-96 flex-col rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 lg:sticky lg:top-3"
    >
      <label htmlFor="deck-card-search" className="text-base font-semibold">
        Explore cards
      </label>
      <input
        id="deck-card-search"
        ref={searchInputRef}
        type="search"
        value={query}
        onChange={(event) => {
          onQueryChange(event.target.value);
        }}
        placeholder="Search cards by name or text…"
        className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
      />

      <p className="mt-2 text-[11px] text-[var(--text-muted)]">
        {isCatalogLoading
          ? 'Loading card catalog…'
          : `Showing ${String(visible.length)} of ${String(results.length)} matching cards`}
      </p>

      <ul className="mt-3 grid grid-cols-3 content-start justify-between gap-x-2 gap-y-3 overflow-y-auto pr-1">
        {visible.map((card) => (
          <DraggableSearchRow
            key={card.id}
            card={card}
            format={format}
            inDeckCount={deckCardCounts.get(card.id) ?? 0}
            selected={selectedCardId === card.id}
            onAddCard={onAddCard}
            onSelectCard={onSelectCard}
          />
        ))}
      </ul>
    </aside>
  );
}
