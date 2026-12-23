import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDndContext,
  useSensor,
  useSensors,
  type DragCancelEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import * as Tabs from '@radix-ui/react-tabs';
import {
  decodeShareFragment,
  MAX_DECK_INPUT_BYTES,
  type Card,
  type DeckSortBy,
  type DeckZone,
} from '@ygo-gaia/deck-core';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { Link } from 'react-router';

import { CardTileVisual } from '../../components/CardTile.js';
import { formatCodecError } from '../../lib/messages.js';
import {
  createSearchClient,
  filterCards,
  loadCardCatalog,
  resolveAssetUrl,
  sortCards,
  useCardSearchStore,
  type SearchClient,
} from '../card-search/index.js';

import { DeckCardDetailsPanel } from './components/DeckCardDetailsPanel.js';
import { DeckManagerBar } from './components/DeckManagerBar.js';
import { DeckSearchSidebar } from './components/DeckSearchSidebar.js';
import { DeckZoneGrid, parseZoneItemId } from './components/DeckZoneGrid.js';
import { ImportExportDialog } from './components/ImportExportDialog.js';
import { exportDecksBackup } from './storage.js';
import { useDeckEditorStore } from './store.js';

const TestHandPanel = lazy(async () => {
  const mod = await import('../test-hand/index.js');
  return { default: mod.TestHandPanel };
});

const SandboxPanel = lazy(async () => {
  const mod = await import('../sandbox/index.js');
  return { default: mod.SandboxPanel };
});

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
    };
    mql.addEventListener('change', onChange);
    return () => {
      mql.removeEventListener('change', onChange);
    };
  }, []);

  return isDesktop;
}

function DeckDragOverlay({
  cardIndex,
  format,
}: {
  cardIndex: ReadonlyMap<number, Card>;
  format: 'tcg' | 'ocg';
}) {
  const { active } = useDndContext();
  const activeId = active === null ? null : String(active.id);
  const cardFromSearch = active?.data.current?.['card'] as Card | undefined;
  const cardId = cardFromSearch?.id ?? parseZoneItemId(activeId ?? '')?.cardId;
  const card = cardFromSearch ?? (cardId === undefined ? undefined : cardIndex.get(cardId));

  return (
    <DragOverlay>
      {card !== undefined ? (
        <div className="deck-drag-overlay">
          <CardTileVisual
            cardId={card.id}
            card={card}
            format={format}
            imageUrl={card.image.small !== null ? resolveAssetUrl(card.image.small) : null}
            showTitle={false}
          />
        </div>
      ) : null}
    </DragOverlay>
  );
}

/** Lazy-loaded Deck Editor page with Main/Extra/Side zones, validation, and import/export. */
export function DeckEditorPage() {
  const [activeTab, setActiveTab] = useState<'deck' | 'search' | 'test-hand' | 'sandbox'>('deck');
  const cards = useCardSearchStore((s) => s.cards);
  const searchFilters = useCardSearchStore((s) => s.filters);
  const updateSearchFilter = useCardSearchStore((s) => s.updateFilter);
  const manifest = useCardSearchStore((s) => s.manifest);
  const catalogStatus = useCardSearchStore((s) => s.catalogStatus);
  const setCatalogLoading = useCardSearchStore((s) => s.setCatalogLoading);
  const setCatalogData = useCardSearchStore((s) => s.setCatalogData);
  const setCatalogError = useCardSearchStore((s) => s.setCatalogError);

  const decks = useDeckEditorStore((s) => s.decks);
  const activeDeckId = useDeckEditorStore((s) => s.activeDeckId);
  const lastDeletedDeck = useDeckEditorStore((s) => s.lastDeletedDeck);
  const highlightedCardIds = useDeckEditorStore((s) => s.highlightedCardIds);
  const storageWarning = useDeckEditorStore((s) => s.storageWarning);
  const announcement = useDeckEditorStore((s) => s.announcement);
  const copyLimitNotice = useDeckEditorStore((s) => s.copyLimitNotice);
  const canUndo = useDeckEditorStore((s) => s.canUndo());
  const canRedo = useDeckEditorStore((s) => s.canRedo());
  const hydrate = useDeckEditorStore((s) => s.hydrate);
  const createDeck = useDeckEditorStore((s) => s.createDeck);
  const selectDeck = useDeckEditorStore((s) => s.selectDeck);
  const renameDeck = useDeckEditorStore((s) => s.renameDeck);
  const duplicateDeck = useDeckEditorStore((s) => s.duplicateDeck);
  const deleteDeck = useDeckEditorStore((s) => s.deleteDeck);
  const undoDeleteDeck = useDeckEditorStore((s) => s.undoDeleteDeck);
  const setFormat = useDeckEditorStore((s) => s.setFormat);
  const addCard = useDeckEditorStore((s) => s.addCard);
  const removeCard = useDeckEditorStore((s) => s.removeCard);
  const moveCard = useDeckEditorStore((s) => s.moveCard);
  const reorderCard = useDeckEditorStore((s) => s.reorderCard);
  const saveActiveDeck = useDeckEditorStore((s) => s.saveActiveDeck);
  const sortDeckZone = useDeckEditorStore((s) => s.sortDeckZone);
  const undo = useDeckEditorStore((s) => s.undo);
  const redo = useDeckEditorStore((s) => s.redo);
  const loadDemoDeck = useDeckEditorStore((s) => s.loadDemoDeck);
  const restoreBackup = useDeckEditorStore((s) => s.restoreBackup);
  const applyImportedDeck = useDeckEditorStore((s) => s.applyImportedDeck);
  const setProbabilityGroups = useDeckEditorStore((s) => s.setProbabilityGroups);
  const announce = useDeckEditorStore((s) => s.announce);
  const clearCopyLimitNotice = useDeckEditorStore((s) => s.clearCopyLimitNotice);

  const query = searchFilters.query;
  const [sortSelection, setSortSelection] = useState<{
    deckId: string | null;
    value: DeckSortBy | '';
  }>({ deckId: null, value: '' });
  const sortMainBy = sortSelection.deckId === activeDeckId ? sortSelection.value : '';
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [searchMatchIds, setSearchMatchIds] = useState<number[] | null>(null);
  const [initialShare] = useState(() => {
    if (typeof window === 'undefined' || !window.location.hash.startsWith('#deck=')) {
      return { open: false, text: '', name: '', error: null as string | null };
    }
    const decoded = decodeShareFragment(window.location.hash);
    if (decoded.ok) {
      return {
        open: true,
        text: decodeURIComponent(window.location.hash.slice('#deck='.length)),
        name: 'Shared Deck',
        error: null as string | null,
      };
    }
    return { open: false, text: '', name: '', error: formatCodecError(decoded.error) };
  });
  const [importOpen, setImportOpen] = useState(initialShare.open);
  const [importSeedText, setImportSeedText] = useState(initialShare.text);
  const [importSeedName, setImportSeedName] = useState(initialShare.name);
  const isDesktop = useIsDesktop();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dragNotice, setDragNotice] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchClientRef = useRef<SearchClient | null>(null);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? null,
    [activeDeckId, decks],
  );

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (cards.length > 0) {
      return;
    }
    setCatalogLoading();
    void loadCardCatalog({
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
  }, [cards.length, setCatalogData, setCatalogError, setCatalogLoading]);

  useEffect(() => {
    const client = createSearchClient({
      onResults: (ids) => {
        setSearchMatchIds(ids);
      },
    });
    searchClientRef.current = client;
    return () => {
      client.dispose();
      searchClientRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (cards.length > 0) {
      searchClientRef.current?.init(cards);
    }
  }, [cards]);

  useEffect(() => {
    if (cards.length === 0 || query.trim().length === 0) {
      return;
    }
    searchClientRef.current?.search(query);
  }, [cards.length, query]);

  useEffect(() => {
    if (initialShare.error !== null) {
      announce(initialShare.error);
    }
    const onHashChange = () => {
      const hash = window.location.hash;
      if (!hash.startsWith('#deck=')) {
        return;
      }
      const decoded = decodeShareFragment(hash);
      if (decoded.ok) {
        setImportSeedText(decodeURIComponent(hash.slice('#deck='.length)));
        setImportSeedName('Shared Deck');
        setImportOpen(true);
      } else {
        announce(formatCodecError(decoded.error));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [announce, initialShare.error]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (activeTab === 'sandbox') {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          void redo();
        } else {
          void undo();
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        void redo();
        return;
      }
      if (event.key === '/' && !isEditableElement(event.target)) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeTab, redo, undo]);

  const cardIndex = useMemo(() => {
    const map = new Map<number, Card>();
    for (const c of cards) {
      map.set(c.id, c);
    }
    return map;
  }, [cards]);

  const selectedCard = selectedCardId === null ? null : (cardIndex.get(selectedCardId) ?? null);
  const availableArchetypes = useMemo(() => {
    const archetypes = new Set<string>();
    for (const card of cards) {
      for (const archetype of card.archetypes) {
        archetypes.add(archetype);
      }
    }
    return Array.from(archetypes).sort((a, b) => a.localeCompare(b));
  }, [cards]);

  const handleAddCard = useCallback(
    (card: Card, targetZone?: DeckZone) => addCard(card, targetZone, undefined, cardIndex),
    [addCard, cardIndex],
  );

  const filteredResults = useMemo(() => {
    const activeMatchIds = query.trim().length > 0 ? searchMatchIds : null;
    const filters = {
      ...searchFilters,
      format: activeDeck?.format ?? searchFilters.format,
    };
    const matchSet = activeMatchIds !== null ? new Set(activeMatchIds) : null;
    const filtered = filterCards(cards, filters, matchSet);
    const rankMap =
      activeMatchIds !== null ? new Map(activeMatchIds.map((id, idx) => [id, idx])) : undefined;
    return sortCards(filtered, query.trim().length > 0 ? 'relevance' : 'name', 'asc', rankMap);
  }, [activeDeck?.format, cards, query, searchFilters, searchMatchIds]);

  const selectedCardCopies = useMemo(() => {
    if (activeDeck === null || selectedCard === null) {
      return 0;
    }
    return [...activeDeck.main, ...activeDeck.extra, ...activeDeck.side].reduce(
      (count, cardId) =>
        count +
        Number(cardId === selectedCard.id || cardIndex.get(cardId)?.name === selectedCard.name),
      0,
    );
  }, [activeDeck, cardIndex, selectedCard]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const notifyDragFailure = useCallback(
    (message: string) => {
      setDragNotice(message);
      announce(message);
    },
    [announce],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      const activeId = String(active.id);
      if (over === null) {
        if (activeId.startsWith('search:')) {
          const draggedCard = active.data.current?.['card'] as Card | undefined;
          notifyDragFailure(
            draggedCard === undefined
              ? 'Could not add the dragged card. Drop it into a deck zone.'
              : `Could not add "${draggedCard.name}": drop it into a deck zone.`,
          );
        }
        return;
      }
      const overId = String(over.id);

      const resolveDropZone = (id: string): DeckZone | null => {
        if (id.startsWith('zone:')) {
          const z = id.slice(5);
          return z === 'main' || z === 'extra' || z === 'side' ? z : null;
        }
        return parseZoneItemId(id)?.zone ?? null;
      };

      if (activeId.startsWith('search:')) {
        const card = active.data.current?.['card'] as Card | undefined;
        const targetZone = resolveDropZone(overId);
        if (card === undefined || targetZone === null) {
          notifyDragFailure(
            card === undefined
              ? 'Could not add the dragged card. Drop it into a deck zone.'
              : `Could not add "${card.name}": drop it into a deck zone.`,
          );
        } else {
          setDragNotice(null);
          void handleAddCard(card, targetZone);
        }
        return;
      }

      const source = parseZoneItemId(activeId);
      if (source === null) {
        return;
      }
      const destItem = parseZoneItemId(overId);
      if (destItem !== null) {
        if (source.zone === destItem.zone) {
          void reorderCard(
            source.zone,
            source.index,
            destItem.index,
            cardIndex.get(source.cardId)?.name,
          );
        } else {
          void moveCard(
            source.zone,
            source.index,
            destItem.zone,
            destItem.index,
            cardIndex.get(source.cardId)?.name,
          );
        }
        return;
      }

      const destZone = resolveDropZone(overId);
      if (destZone !== null && destZone !== source.zone) {
        void moveCard(
          source.zone,
          source.index,
          destZone,
          undefined,
          cardIndex.get(source.cardId)?.name,
        );
      }
    },
    [cardIndex, handleAddCard, moveCard, notifyDragFailure, reorderCard],
  );

  const handleDragCancel = useCallback(
    (event: DragCancelEvent) => {
      if (String(event.active.id).startsWith('search:')) {
        const card = event.active.data.current?.['card'] as Card | undefined;
        notifyDragFailure(
          card === undefined
            ? 'Card drag cancelled.'
            : `Could not add "${card.name}": card drag cancelled.`,
        );
      }
    },
    [notifyDragFailure],
  );

  const handleFileDrop = async (event: DragEvent<HTMLDivElement>) => {
    const file = event.dataTransfer.files[0];
    if (file === undefined || !file.name.toLowerCase().endsWith('.ydk')) {
      return;
    }
    event.preventDefault();
    if (file.size > MAX_DECK_INPUT_BYTES) {
      announce('Dropped .ydk file exceeds the 256 KB maximum size limit.');
      return;
    }
    const text = await file.text();
    setImportSeedText(text);
    setImportSeedName(file.name.replace(/\.ydk$/iu, ''));
    setImportOpen(true);
  };

  const handleExportBackup = () => {
    const json = exportDecksBackup(decks);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ygo-gaia-decks-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    announce(`Exported backup of ${String(decks.length)} deck(s).`);
  };

  const deckManagerBar = (
    <DeckManagerBar
      decks={decks}
      activeDeck={activeDeck}
      lastDeletedDeckName={lastDeletedDeck?.name ?? null}
      onSelectDeck={selectDeck}
      onCreateDeck={async (name) => {
        await createDeck(name);
      }}
      onRenameDeck={renameDeck}
      onDuplicateDeck={duplicateDeck}
      onDeleteDeck={deleteDeck}
      onUndoDelete={undoDeleteDeck}
      onFormatChange={setFormat}
      onLoadDemo={loadDemoDeck}
      onExportBackup={handleExportBackup}
      onRestoreBackup={async (raw) => {
        await restoreBackup(raw);
      }}
      onOpenImportExport={() => {
        setImportSeedText('');
        setImportSeedName('');
        setImportOpen(true);
      }}
    />
  );

  const mainDeckHeaderActions = (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={!canUndo}
        onClick={() => {
          void undo();
        }}
        className="deck-toolbar-control px-2.5 text-xs disabled:opacity-40"
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!canRedo}
        onClick={() => {
          void redo();
        }}
        className="deck-toolbar-control px-2.5 text-xs disabled:opacity-40"
      >
        Redo
      </button>
      <label htmlFor="main-deck-sort" className="ml-1 text-[11px] text-[var(--text-muted)]">
        Sort
      </label>
      <select
        id="main-deck-sort"
        value={sortMainBy}
        aria-label="Sort Main Deck by"
        onChange={(event) => {
          const value = event.target.value;
          if (value === 'type' || value === 'name' || value === 'level') {
            setSortSelection({ deckId: activeDeckId, value });
            setSaveNotice(null);
            void sortDeckZone('main', cardIndex, value).then(() => {
              const saveFailed = useDeckEditorStore.getState().storageWarning !== null;
              setSaveNotice(
                saveFailed
                  ? 'Sort applied, but the deck could not be saved.'
                  : `Main Deck sorted by ${value}.`,
              );
            });
          }
        }}
        className="deck-toolbar-control px-2 text-xs"
      >
        <option value="" disabled>
          Sort by…
        </option>
        <option value="type">Type</option>
        <option value="name">Name</option>
        <option value="level">Level</option>
      </select>
      <button
        type="button"
        aria-label="Save active deck"
        onClick={() => {
          void saveActiveDeck().then((saved) => {
            const warning = useDeckEditorStore.getState().storageWarning;
            setSaveNotice(
              saved
                ? `Saved deck "${activeDeck?.name ?? ''}".`
                : (warning ?? 'No active deck to save.'),
            );
          });
        }}
        className="deck-toolbar-control px-2.5 text-xs"
      >
        Save
      </button>
    </div>
  );

  const editorZones =
    activeDeck !== null ? (
      <div className="deck-editor-zones">
        <DeckZoneGrid
          zone="main"
          title="Main Deck"
          limitLabel="40–60"
          headerActions={mainDeckHeaderActions}
          cardIds={activeDeck.main}
          cardIndex={cardIndex}
          format={activeDeck.format}
          highlightedCardIds={highlightedCardIds}
          selectedCardId={selectedCardId}
          onAddCard={(card, zone) => {
            void handleAddCard(card, zone);
          }}
          onSelectCard={setSelectedCardId}
          onRemove={(z, idx, name) => {
            void removeCard(z, idx, name);
          }}
          onMoveZone={(from, idx, to, name) => {
            void moveCard(from, idx, to, undefined, name);
          }}
        />

        <DeckZoneGrid
          zone="extra"
          title="Extra Deck"
          limitLabel="0–15"
          cardIds={activeDeck.extra}
          cardIndex={cardIndex}
          format={activeDeck.format}
          highlightedCardIds={highlightedCardIds}
          selectedCardId={selectedCardId}
          onAddCard={(card, zone) => {
            void handleAddCard(card, zone);
          }}
          onSelectCard={setSelectedCardId}
          onRemove={(z, idx, name) => {
            void removeCard(z, idx, name);
          }}
          onMoveZone={(from, idx, to, name) => {
            void moveCard(from, idx, to, undefined, name);
          }}
        />

        <DeckZoneGrid
          zone="side"
          title="Side Deck"
          limitLabel="0–15"
          cardIds={activeDeck.side}
          cardIndex={cardIndex}
          format={activeDeck.format}
          highlightedCardIds={highlightedCardIds}
          selectedCardId={selectedCardId}
          onAddCard={(card, zone) => {
            void handleAddCard(card, zone);
          }}
          onSelectCard={setSelectedCardId}
          onRemove={(z, idx, name) => {
            void removeCard(z, idx, name);
          }}
          onMoveZone={(from, idx, to, name) => {
            void moveCard(from, idx, to, undefined, name);
          }}
        />
      </div>
    ) : (
      <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center text-sm text-[var(--text-muted)]">
        Create a deck, choose a demo from the actions menu, or import a `.ydk` / `ydke://` list.
      </p>
    );

  const searchPanel = (
    <DeckSearchSidebar
      query={query}
      onQueryChange={(next) => {
        updateSearchFilter('query', next);
      }}
      searchInputRef={searchInputRef}
      results={filteredResults}
      availableArchetypes={availableArchetypes}
      selectedCardId={selectedCardId}
      format={activeDeck?.format ?? 'tcg'}
      isCatalogLoading={catalogStatus === 'loading'}
      onAddCard={(card) => {
        void handleAddCard(card);
      }}
      onSelectCard={setSelectedCardId}
    />
  );

  const cardDetailsPanel = (
    <DeckCardDetailsPanel
      key={selectedCard?.id ?? 'empty'}
      card={selectedCard}
      format={activeDeck?.format ?? 'tcg'}
      copiesInDeck={selectedCardCopies}
      onAddCard={(card) => {
        void handleAddCard(card);
      }}
    />
  );

  const testHandContent =
    activeDeck !== null ? (
      <Suspense fallback={<p role="status">Loading test hand…</p>}>
        <TestHandPanel
          key={activeDeck.id}
          deck={activeDeck}
          cardIndex={cardIndex}
          onUpdateGroups={setProbabilityGroups}
          onAnnounce={announce}
        />
      </Suspense>
    ) : (
      <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center text-sm text-[var(--text-muted)]">
        Create or load a deck above to test opening hands and probabilities.
      </p>
    );

  const sandboxContent =
    activeDeck !== null ? (
      <Suspense fallback={<p role="status">Loading sandbox…</p>}>
        <SandboxPanel
          key={activeDeck.id}
          deck={activeDeck}
          cardIndex={cardIndex}
          onAnnounce={announce}
        />
      </Suspense>
    ) : (
      <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center text-sm text-[var(--text-muted)]">
        Create or load a deck above to launch the Sandbox board.
      </p>
    );
  const visibleNotice = copyLimitNotice ?? dragNotice ?? saveNotice;

  return (
    <div
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
        }
      }}
      onDrop={(event) => {
        void handleFileDrop(event);
      }}
      className="deck-editor-shell flex flex-col"
    >
      <Tabs.Root
        className="deck-editor-tabs-root"
        value={isDesktop && activeTab === 'search' ? 'deck' : activeTab}
        onValueChange={(value) => {
          setActiveTab(value as 'deck' | 'search' | 'test-hand' | 'sandbox');
          setMobileMenuOpen(false);
        }}
      >
        <header className="deck-editor-header">
          <h1 className="sr-only">Deck Editor</h1>
          <Link to="/" className="deck-editor-brand">
            YGO Gaia
          </Link>
          <nav aria-label="Deck editor navigation" className="deck-header-nav">
            <Link to="/deck" aria-current="page">
              Deck Builder
            </Link>
            <Link to="/cards">Card Explorer</Link>
            <Link to="/audit">Analytics</Link>
          </nav>
          <details
            className="deck-header-menu"
            open={isDesktop || mobileMenuOpen}
            onToggle={(event) => {
              if (!isDesktop) {
                setMobileMenuOpen(event.currentTarget.open);
              }
            }}
          >
            <summary className="deck-header-menu-toggle">Menu</summary>
            <div className="deck-header-menu-content">
              {!isDesktop ? (
                <nav aria-label="Deck editor navigation" className="deck-header-mobile-nav">
                  <Link to="/deck">Deck Builder</Link>
                  <Link to="/cards">Card Explorer</Link>
                  <Link to="/audit">Analytics</Link>
                </nav>
              ) : null}
              {deckManagerBar}
              <Tabs.List className="deck-editor-tabs">
                <Tabs.Trigger value="deck" className="deck-editor-tab">
                  Deck
                </Tabs.Trigger>
                {!isDesktop ? (
                  <Tabs.Trigger value="search" className="deck-editor-tab">
                    Card Search
                  </Tabs.Trigger>
                ) : null}
                <Tabs.Trigger value="test-hand" className="deck-editor-tab">
                  Test Hand
                </Tabs.Trigger>
                <Tabs.Trigger value="sandbox" className="deck-editor-tab">
                  Sandbox
                </Tabs.Trigger>
              </Tabs.List>
              {activeDeck !== null ? (
                <Link
                  to={`/duel?deckId=${encodeURIComponent(activeDeck.id)}`}
                  className="deck-toolbar-control deck-solo-duel-link"
                >
                  Solo Duel (Engine)
                </Link>
              ) : null}
            </div>
          </details>
          <p role="status" aria-live="polite" className="sr-only">
            {visibleNotice === announcement ? '' : announcement}
          </p>
        </header>

        {storageWarning !== null ? (
          <div
            role="alert"
            className="deck-storage-warning rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
          >
            {storageWarning}
          </div>
        ) : null}

        <Tabs.Content value="deck" className="deck-editor-tab-content">
          <DndContext sensors={sensors} onDragEnd={handleDragEnd} onDragCancel={handleDragCancel}>
            <div
              className={
                isDesktop
                  ? 'deck-editor-workspace deck-editor-workspace-desktop'
                  : 'deck-editor-workspace'
              }
            >
              {isDesktop ? searchPanel : null}
              {editorZones}
              {isDesktop ? (
                <div className="deck-editor-details">{cardDetailsPanel}</div>
              ) : (
                cardDetailsPanel
              )}
            </div>
            <DeckDragOverlay cardIndex={cardIndex} format={activeDeck?.format ?? 'tcg'} />
          </DndContext>
        </Tabs.Content>
        {!isDesktop ? (
          <Tabs.Content value="search" className="deck-editor-tab-content">
            <DndContext sensors={sensors} onDragEnd={handleDragEnd} onDragCancel={handleDragCancel}>
              <div className="deck-editor-mobile-search">
                {searchPanel}
                {cardDetailsPanel}
              </div>
              <DeckDragOverlay cardIndex={cardIndex} format={activeDeck?.format ?? 'tcg'} />
            </DndContext>
          </Tabs.Content>
        ) : null}
        <Tabs.Content value="test-hand" className="deck-editor-tab-content">
          {testHandContent}
        </Tabs.Content>
        <Tabs.Content value="sandbox" className="deck-editor-tab-content">
          {sandboxContent}
        </Tabs.Content>
      </Tabs.Root>

      {visibleNotice !== null ? (
        <div
          role="alert"
          aria-live="assertive"
          className="copy-limit-toast fixed bottom-4 left-1/2 z-50 flex w-[min(90vw,28rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-lg border border-amber-400/50 bg-[#222635] px-4 py-3 text-sm text-white shadow-xl"
        >
          <span>{visibleNotice}</span>
          <button
            type="button"
            aria-label="Close deck notice"
            onClick={() => {
              clearCopyLimitNotice();
              setDragNotice(null);
              setSaveNotice(null);
            }}
            className="shrink-0 rounded border border-white/20 px-2 py-1 text-xs font-medium hover:bg-white/10"
          >
            Close
          </button>
        </div>
      ) : null}

      <ImportExportDialog
        key={`${String(importOpen)}-${importSeedName}`}
        open={importOpen}
        onOpenChange={setImportOpen}
        activeDeck={activeDeck}
        cardIndex={cardIndex}
        {...(manifest?.upcomingBanlist !== undefined
          ? { upcomingBanlists: manifest.upcomingBanlist }
          : {})}
        initialRawText={importSeedText}
        initialDeckName={importSeedName}
        onApplyImport={applyImportedDeck}
        onAnnounce={announce}
      />
    </div>
  );
}
