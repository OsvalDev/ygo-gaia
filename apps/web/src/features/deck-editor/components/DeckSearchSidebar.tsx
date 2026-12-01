import { useDraggable } from '@dnd-kit/core';
import { formatCardStat, type Card, type DeckFormat } from '@ygo-gaia/deck-core';
import { type RefObject } from 'react';

import { BanlistBadge } from '../../../components/BanlistBadge.js';
import { resolveAssetUrl } from '../../card-search/index.js';

export interface DeckSearchSidebarProps {
  query: string;
  onQueryChange: (next: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  results: ReadonlyArray<Card>;
  format: DeckFormat;
  isCatalogLoading: boolean;
  onAddCard: (card: Card) => void;
}

function DraggableSearchRow({
  card,
  format,
  onAddCard,
}: {
  card: Card;
  format: DeckFormat;
  onAddCard: (card: Card) => void;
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
      className={`flex items-center justify-between gap-2 rounded border border-[var(--border)] bg-[var(--surface)] p-1.5 text-xs ${
        isDragging ? 'opacity-60' : ''
      }`}
    >
      <div
        {...attributes}
        {...listeners}
        className="flex min-w-0 flex-1 cursor-grab items-center gap-2 active:cursor-grabbing"
      >
        {card.image.small !== null ? (
          <img
            src={resolveAssetUrl(card.image.small)}
            alt=""
            loading="lazy"
            className="h-10 w-7 shrink-0 rounded object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-10 w-7 shrink-0 items-center justify-center rounded border border-dashed border-[var(--border)] text-[9px] text-[var(--text-muted)]"
          >
            {card.frameType.slice(0, 3)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <BanlistBadge status={card.banlist[format]} />
            <span className="truncate font-medium">{card.name}</span>
          </div>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {card.frameType} · ATK {formatCardStat(card.atk)} / DEF {formatCardStat(card.def)}
          </p>
        </div>
      </div>

      <button
        type="button"
        aria-label={`Add ${card.name} to deck`}
        onClick={() => {
          onAddCard(card);
        }}
        className="shrink-0 rounded bg-[var(--accent)] px-2 py-1 text-[11px] font-medium text-[var(--accent-text)]"
      >
        + Add
      </button>
    </li>
  );
}

/** Compact card search sidebar for adding or dragging cards into the deck editor. */
export function DeckSearchSidebar({
  query,
  onQueryChange,
  searchInputRef,
  results,
  format,
  isCatalogLoading,
  onAddCard,
}: DeckSearchSidebarProps) {
  const visible = results.slice(0, 60);

  return (
    <aside
      aria-label="Card search for deck"
      className="flex flex-col rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
    >
      <label htmlFor="deck-card-search" className="text-xs font-semibold">
        Add cards (press / to focus, right-click to quick add)
      </label>
      <input
        id="deck-card-search"
        ref={searchInputRef}
        type="search"
        value={query}
        onChange={(event) => {
          onQueryChange(event.target.value);
        }}
        placeholder="Search by name or text…"
        className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
      />

      <p className="mt-2 text-[11px] text-[var(--text-muted)]">
        {isCatalogLoading
          ? 'Loading card catalog…'
          : `Showing ${String(visible.length)} of ${String(results.length)} matching cards`}
      </p>

      <ul className="mt-2 max-h-[62vh] space-y-1.5 overflow-y-auto pr-1">
        {visible.map((card) => (
          <DraggableSearchRow key={card.id} card={card} format={format} onAddCard={onAddCard} />
        ))}
      </ul>
    </aside>
  );
}
