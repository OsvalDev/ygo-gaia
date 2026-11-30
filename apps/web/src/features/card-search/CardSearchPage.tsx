import { useCallback, useEffect, useMemo, useRef } from 'react';

import { CardDetailDialog } from './components/CardDetailDialog.js';
import { CardResults } from './components/CardResults.js';
import { FilterPanel } from './components/FilterPanel.js';
import { SearchToolbar } from './components/SearchToolbar.js';
import { filterCards, sortCards } from './filters.js';
import { loadCardCatalog, resetLocalCatalogDb } from './loader.js';
import { createSearchClient, type SearchClient } from './searchClient.js';
import { useCardSearchStore } from './store.js';
import { useUrlFilterSync } from './useUrlFilterSync.js';

/** Lazy-loaded Card Catalog & Search page. */
export function CardSearchPage() {
  useUrlFilterSync();

  const cards = useCardSearchStore((state) => state.cards);
  const filters = useCardSearchStore((state) => state.filters);
  const searchMatchIds = useCardSearchStore((state) => state.searchMatchIds);
  const setCatalogLoading = useCardSearchStore((state) => state.setCatalogLoading);
  const setCatalogData = useCardSearchStore((state) => state.setCatalogData);
  const setCatalogError = useCardSearchStore((state) => state.setCatalogError);
  const setSearchResults = useCardSearchStore((state) => state.setSearchResults);
  const selectCard = useCardSearchStore((state) => state.selectCard);

  const searchClientRef = useRef<SearchClient | null>(null);
  const cardButtonsRef = useRef<Map<number, HTMLButtonElement>>(new Map());

  const runLoad = useCallback(async () => {
    setCatalogLoading();
    await loadCardCatalog({
      onData: (snapshot) => {
        setCatalogData({
          cards: snapshot.cards,
          manifest: snapshot.manifest,
          isRefreshing: snapshot.isRefreshing,
          ...(snapshot.staleError !== undefined ? { staleError: snapshot.staleError } : {}),
        });
      },
      onError: (err) => {
        setCatalogError({
          storageCorrupted: err.kind === 'storage-corrupted',
          message: err.message,
        });
      },
    });
  }, [setCatalogData, setCatalogError, setCatalogLoading]);

  useEffect(() => {
    void runLoad();
  }, [runLoad]);

  useEffect(() => {
    const client = createSearchClient({
      onResults: (ids, durationMs) => {
        setSearchResults(ids, durationMs);
      },
    });
    searchClientRef.current = client;
    return () => {
      client.dispose();
      searchClientRef.current = null;
    };
  }, [setSearchResults]);

  useEffect(() => {
    if (cards.length > 0) {
      searchClientRef.current?.init(cards);
    }
  }, [cards]);

  useEffect(() => {
    if (cards.length === 0) {
      return;
    }
    searchClientRef.current?.search(filters.query);
  }, [cards.length, filters.query]);

  const availableArchetypes = useMemo(() => {
    const set = new Set<string>();
    for (const card of cards) {
      for (const arch of card.archetypes) {
        set.add(arch);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [cards]);

  const matchingIdSet = useMemo(
    () => (searchMatchIds !== null ? new Set(searchMatchIds) : null),
    [searchMatchIds],
  );

  const relevanceRank = useMemo(() => {
    if (searchMatchIds === null) {
      return undefined;
    }
    const map = new Map<number, number>();
    searchMatchIds.forEach((id, idx) => {
      map.set(id, idx);
    });
    return map;
  }, [searchMatchIds]);

  const visibleCards = useMemo(() => {
    const filtered = filterCards(cards, filters, matchingIdSet);
    return sortCards(filtered, filters.sortBy, filters.sortDir, relevanceRank);
  }, [cards, filters, matchingIdSet, relevanceRank]);

  const selectedCard = useMemo(
    () =>
      filters.selectedCardId !== null
        ? (cards.find((card) => card.id === filters.selectedCardId) ?? null)
        : null,
    [cards, filters.selectedCardId],
  );

  const handleResetStorage = useCallback(() => {
    void resetLocalCatalogDb().then(() => runLoad());
  }, [runLoad]);

  const handleRegisterCardButton = useCallback((cardId: number, el: HTMLButtonElement | null) => {
    if (el === null) {
      cardButtonsRef.current.delete(cardId);
    } else {
      cardButtonsRef.current.set(cardId, el);
    }
  }, []);

  const handleReturnFocus = useCallback((cardId: number) => {
    cardButtonsRef.current.get(cardId)?.focus();
  }, []);

  return (
    <section aria-labelledby="catalog-heading" className="space-y-5">
      <div className="space-y-1">
        <h1 id="catalog-heading" className="text-2xl font-bold tracking-tight">
          Card Catalog
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Search and filter the full Yu-Gi-Oh! card pool instantaneously in your browser.
        </p>
      </div>

      <SearchToolbar />

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <FilterPanel availableArchetypes={availableArchetypes} />
        <div className="min-w-0 flex-1">
          <CardResults
            cards={visibleCards}
            onResetStorage={handleResetStorage}
            onCardButtonRef={handleRegisterCardButton}
          />
        </div>
      </div>

      <CardDetailDialog
        card={selectedCard}
        onClose={() => {
          selectCard(null);
        }}
        onReturnFocus={handleReturnFocus}
      />
    </section>
  );
}
