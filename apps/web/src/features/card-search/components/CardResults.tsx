import { useVirtualizer } from '@tanstack/react-virtual';
import { formatCardStat, type Card } from '@ygo-gaia/deck-core';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { BanlistBadge } from '../../../components/BanlistBadge.js';
import { resolveAssetUrl } from '../loader.js';
import { useCardSearchStore } from '../store.js';

export interface CardResultsProps {
  cards: ReadonlyArray<Card>;
  onResetStorage: () => void;
  onCardButtonRef?: (cardId: number, el: HTMLButtonElement | null) => void;
}

const GRID_ROW_HEIGHT = 272;
const LIST_ROW_HEIGHT = 68;

function getColumnCount(width: number): number {
  if (width >= 1024) {
    return 5;
  }
  if (width >= 768) {
    return 4;
  }
  if (width >= 480) {
    return 3;
  }
  return 2;
}

function CardThumbnail({ card }: { card: Card }) {
  const [failed, setFailed] = useState(false);

  if (card.image.small === null || failed) {
    return (
      <div
        aria-hidden="true"
        className="flex aspect-[59/86] w-full items-center justify-center rounded border border-dashed border-[var(--border)] bg-[var(--surface)] p-2 text-center text-xs text-[var(--text-muted)]"
      >
        <span>{card.name}</span>
      </div>
    );
  }

  return (
    <img
      src={resolveAssetUrl(card.image.small)}
      alt={card.name}
      loading="lazy"
      onError={() => {
        setFailed(true);
      }}
      className="aspect-[59/86] w-full rounded object-cover"
    />
  );
}

/** Virtualized card results grid and compact list with roving-tabIndex keyboard navigation. */
export function CardResults({ cards, onResetStorage, onCardButtonRef }: CardResultsProps) {
  const catalogStatus = useCardSearchStore((state) => state.catalogStatus);
  const isRefreshing = useCardSearchStore((state) => state.isRefreshing);
  const staleNotice = useCardSearchStore((state) => state.staleNotice);
  const storageCorrupted = useCardSearchStore((state) => state.storageCorrupted);
  const errorMessage = useCardSearchStore((state) => state.errorMessage);
  const viewMode = useCardSearchStore((state) => state.filters.viewMode);
  const format = useCardSearchStore((state) => state.filters.format);
  const selectCard = useCardSearchStore((state) => state.selectCard);
  const resetFilters = useCardSearchStore((state) => state.resetFilters);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [columns, setColumns] = useState(3);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const el = scrollRef.current;
    if (el === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const updateCols = () => {
      if (el.clientWidth > 0) {
        setColumns(getColumnCount(el.clientWidth));
      }
    };
    updateCols();
    const observer = new ResizeObserver(updateCols);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  const effectiveCols = viewMode === 'list' ? 1 : columns;
  const rowCount = Math.ceil(cards.length / effectiveCols);
  const boundedActiveIndex = cards.length > 0 ? Math.min(activeIndex, cards.length - 1) : 0;

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (viewMode === 'list' ? LIST_ROW_HEIGHT : GRID_ROW_HEIGHT),
    overscan: 4,
    initialRect: { width: 900, height: 700 },
    observeElementRect: (instance, cb) => {
      const el = instance.scrollElement;
      if (el === null) {
        return;
      }
      const emit = () => {
        const rect = el.getBoundingClientRect();
        cb({
          width: rect.width > 0 ? rect.width : 900,
          height: rect.height > 0 ? rect.height : 700,
        });
      };
      emit();
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver(emit);
      observer.observe(el);
      return () => {
        observer.disconnect();
      };
    },
  });

  const focusIndex = (nextIndex: number) => {
    if (cards.length === 0) {
      return;
    }
    const clamped = Math.max(0, Math.min(cards.length - 1, nextIndex));
    setActiveIndex(clamped);
    const row = Math.floor(clamped / effectiveCols);
    virtualizer.scrollToIndex(row);
    const targetCard = cards[clamped];
    if (targetCard !== undefined) {
      queueMicrotask(() => {
        buttonRefs.current.get(targetCard.id)?.focus();
      });
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (cards.length === 0) {
      return;
    }
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        focusIndex(boundedActiveIndex + 1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        focusIndex(boundedActiveIndex - 1);
        break;
      case 'ArrowDown':
        event.preventDefault();
        focusIndex(boundedActiveIndex + effectiveCols);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusIndex(boundedActiveIndex - effectiveCols);
        break;
      case 'Home':
        event.preventDefault();
        focusIndex(0);
        break;
      case 'End':
        event.preventDefault();
        focusIndex(cards.length - 1);
        break;
      default:
        break;
    }
  };

  const registerRef = (cardId: number, el: HTMLButtonElement | null) => {
    if (el === null) {
      buttonRefs.current.delete(cardId);
    } else {
      buttonRefs.current.set(cardId, el);
    }
    onCardButtonRef?.(cardId, el);
  };

  if (catalogStatus === 'error') {
    return (
      <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-6 text-sm">
        <p className="font-semibold">
          {storageCorrupted
            ? 'Local card cache appears corrupted.'
            : 'Unable to load the card catalog.'}
        </p>
        <p className="mt-1 text-[var(--text-muted)]">{errorMessage}</p>
        {storageCorrupted ? (
          <button
            type="button"
            onClick={onResetStorage}
            className="mt-3 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
          >
            Reset local cache
          </button>
        ) : null}
      </div>
    );
  }

  const virtualRows = virtualizer.getVirtualItems();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <p aria-live="polite" role="status">
          {catalogStatus === 'loading' && cards.length === 0
            ? 'Loading card catalog…'
            : `Showing ${String(cards.length)} ${cards.length === 1 ? 'card' : 'cards'}`}
        </p>
        {isRefreshing ? <span>Checking for updates…</span> : null}
      </div>

      {staleNotice !== null ? (
        <p
          role="status"
          className="rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-muted)]"
        >
          Offline or update failed — showing cached card catalog.
        </p>
      ) : null}

      {catalogStatus === 'ready' && cards.length === 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-8 text-center text-sm">
          <p className="font-medium">No cards match the active filters.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-3 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div
          ref={scrollRef}
          aria-label="Card search results"
          role="region"
          className="h-[68vh] min-h-[360px] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
        >
          <div
            style={{ height: `${String(virtualizer.getTotalSize())}px` }}
            className="relative w-full"
          >
            {virtualRows.map((virtualRow) => {
              const startIndex = virtualRow.index * effectiveCols;
              const rowCards = cards.slice(startIndex, startIndex + effectiveCols);

              return (
                <div
                  key={virtualRow.key}
                  style={
                    viewMode === 'grid'
                      ? {
                          transform: `translateY(${String(virtualRow.start)}px)`,
                          height: `${String(virtualRow.size)}px`,
                          gridTemplateColumns: `repeat(${String(effectiveCols)}, minmax(0, 1fr))`,
                        }
                      : {
                          transform: `translateY(${String(virtualRow.start)}px)`,
                          height: `${String(virtualRow.size)}px`,
                        }
                  }
                  className={
                    viewMode === 'list'
                      ? 'absolute top-0 left-0 w-full pb-1.5'
                      : 'absolute top-0 left-0 grid w-full gap-3 pb-3'
                  }
                >
                  {rowCards.map((card, offset) => {
                    const itemIndex = startIndex + offset;
                    const isTabTarget = itemIndex === boundedActiveIndex;

                    if (viewMode === 'list') {
                      return (
                        <button
                          key={card.id}
                          ref={(el) => {
                            registerRef(card.id, el);
                          }}
                          type="button"
                          tabIndex={isTabTarget ? 0 : -1}
                          onKeyDown={handleKeyDown}
                          onFocus={() => {
                            setActiveIndex(itemIndex);
                          }}
                          onClick={() => {
                            setActiveIndex(itemIndex);
                            selectCard(card.id);
                          }}
                          className="flex h-full w-full items-center justify-between rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-sm hover:border-[var(--accent)] focus:outline-2 focus:outline-[var(--accent)]"
                        >
                          <span className="flex items-center gap-2 truncate font-medium">
                            <BanlistBadge status={card.banlist[format]} />
                            <span className="truncate">{card.name}</span>
                          </span>
                          <span className="ml-3 shrink-0 text-xs text-[var(--text-muted)]">
                            {card.frameType} · ATK {formatCardStat(card.atk)} / DEF{' '}
                            {formatCardStat(card.def)}
                          </span>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={card.id}
                        ref={(el) => {
                          registerRef(card.id, el);
                        }}
                        type="button"
                        tabIndex={isTabTarget ? 0 : -1}
                        onKeyDown={handleKeyDown}
                        onFocus={() => {
                          setActiveIndex(itemIndex);
                        }}
                        onClick={() => {
                          setActiveIndex(itemIndex);
                          selectCard(card.id);
                        }}
                        className="flex h-full flex-col rounded-md border border-[var(--border)] bg-[var(--surface)] p-2 text-left hover:border-[var(--accent)] focus:outline-2 focus:outline-[var(--accent)]"
                      >
                        <div className="relative">
                          <CardThumbnail card={card} />
                          <BanlistBadge
                            status={card.banlist[format]}
                            className="absolute top-1 left-1"
                          />
                        </div>
                        <span className="mt-1.5 line-clamp-2 text-xs font-medium">{card.name}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
