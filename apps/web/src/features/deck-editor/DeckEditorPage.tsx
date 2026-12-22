import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import * as Tabs from '@radix-ui/react-tabs';
import {
  computeDeckCounts,
  decodeShareFragment,
  getFormatRules,
  MAX_DECK_INPUT_BYTES,
  validateDeck,
  type Card,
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

import { formatCodecError } from '../../lib/messages.js';
import {
  createSearchClient,
  DEFAULT_FILTER_STATE,
  filterCards,
  loadCardCatalog,
  sortCards,
  useCardSearchStore,
  type SearchClient,
} from '../card-search/index.js';

import { DeckCardDetailsPanel } from './components/DeckCardDetailsPanel.js';
import { DeckManagerBar } from './components/DeckManagerBar.js';
import { DeckSearchSidebar } from './components/DeckSearchSidebar.js';
import { DeckZoneGrid, parseZoneItemId } from './components/DeckZoneGrid.js';
import { ImportExportDialog } from './components/ImportExportDialog.js';
import { ValidationPanel } from './components/ValidationPanel.js';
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

/** Lazy-loaded Deck Editor page with Main/Extra/Side zones, validation, and import/export. */
export function DeckEditorPage() {
  const [activeTab, setActiveTab] = useState<'deck' | 'search' | 'test-hand' | 'sandbox'>('deck');
  const cards = useCardSearchStore((s) => s.cards);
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
  const sortDeckZone = useDeckEditorStore((s) => s.sortDeckZone);
  const undo = useDeckEditorStore((s) => s.undo);
  const redo = useDeckEditorStore((s) => s.redo);
  const loadDemoDeck = useDeckEditorStore((s) => s.loadDemoDeck);
  const restoreBackup = useDeckEditorStore((s) => s.restoreBackup);
  const applyImportedDeck = useDeckEditorStore((s) => s.applyImportedDeck);
  const setHighlightedCardIds = useDeckEditorStore((s) => s.setHighlightedCardIds);
  const setProbabilityGroups = useDeckEditorStore((s) => s.setProbabilityGroups);
  const announce = useDeckEditorStore((s) => s.announce);
  const clearCopyLimitNotice = useDeckEditorStore((s) => s.clearCopyLimitNotice);

  const [query, setQuery] = useState('');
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

  const handleAddCard = useCallback(
    (card: Card, targetZone?: DeckZone) => addCard(card, targetZone, undefined, cardIndex),
    [addCard, cardIndex],
  );

  const filteredResults = useMemo(() => {
    const activeMatchIds = query.trim().length > 0 ? searchMatchIds : null;
    const filters = {
      ...DEFAULT_FILTER_STATE,
      query,
      format: activeDeck?.format ?? 'tcg',
    };
    const matchSet = activeMatchIds !== null ? new Set(activeMatchIds) : null;
    const filtered = filterCards(cards, filters, matchSet);
    const rankMap =
      activeMatchIds !== null ? new Map(activeMatchIds.map((id, idx) => [id, idx])) : undefined;
    return sortCards(filtered, query.trim().length > 0 ? 'relevance' : 'name', 'asc', rankMap);
  }, [activeDeck?.format, cards, query, searchMatchIds]);

  const counts = useMemo(
    () => (activeDeck !== null ? computeDeckCounts(activeDeck, cardIndex) : null),
    [activeDeck, cardIndex],
  );

  const deckCardCounts = useMemo(() => {
    const result = new Map<number, number>();
    if (activeDeck !== null) {
      const countsByName = new Map<string, number>();
      for (const cardId of [...activeDeck.main, ...activeDeck.extra, ...activeDeck.side]) {
        const card = cardIndex.get(cardId);
        if (card !== undefined) {
          countsByName.set(card.name, (countsByName.get(card.name) ?? 0) + 1);
        }
      }
      for (const card of cards) {
        const count = countsByName.get(card.name);
        if (count !== undefined) {
          result.set(card.id, count);
        }
      }
    }
    return result;
  }, [activeDeck, cardIndex, cards]);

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

  const validation = useMemo(() => {
    if (activeDeck === null) {
      return null;
    }
    const rules = getFormatRules(activeDeck.format, manifest?.upcomingBanlist);
    return validateDeck(activeDeck, cardIndex, rules);
  }, [activeDeck, cardIndex, manifest?.upcomingBanlist]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over === null) {
        return;
      }
      const activeId = String(active.id);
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
        if (card !== undefined) {
          void handleAddCard(card, targetZone ?? undefined);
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
    [cardIndex, handleAddCard, moveCard, reorderCard],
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

  const editorZones =
    activeDeck !== null ? (
      <div className="space-y-4">
        {validation !== null ? (
          <ValidationPanel
            result={validation}
            formatLabel={activeDeck.format.toUpperCase()}
            onHighlightCards={setHighlightedCardIds}
          />
        ) : null}

        <DeckZoneGrid
          zone="main"
          title="Main Deck"
          limitLabel="40–60"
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
          onReorder={(z, from, to, name) => {
            void reorderCard(z, from, to, name);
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
          onReorder={(z, from, to, name) => {
            void reorderCard(z, from, to, name);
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
          onReorder={(z, from, to, name) => {
            void reorderCard(z, from, to, name);
          }}
        />
      </div>
    ) : (
      <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center text-sm text-[var(--text-muted)]">
        Create a new deck, load a demo deck above, or import a `.ydk` / `ydke://` list to begin.
      </p>
    );

  const searchPanel = (
    <DeckSearchSidebar
      query={query}
      onQueryChange={setQuery}
      searchInputRef={searchInputRef}
      results={filteredResults}
      deckCardCounts={deckCardCounts}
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
      className="deck-editor-shell flex flex-col gap-4 pb-4"
    >
      <header className="flex min-h-16 flex-wrap items-center gap-4 border-b border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 lg:px-5">
        <h1 className="sr-only">Deck Editor</h1>
        <Link to="/" className="shrink-0 text-xl font-semibold tracking-tight">
          YGO Gaia
        </Link>
        <nav aria-label="Deck editor navigation" className="flex items-center gap-1">
          <Link
            to="/deck"
            aria-current="page"
            className="rounded-lg border border-[var(--border)] bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-text)]"
          >
            Deck Builder
          </Link>
          <Link
            to="/cards"
            className="rounded-lg border border-transparent px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border)] hover:bg-[var(--surface)]"
          >
            Card Explorer
          </Link>
          <Link
            to="/audit"
            className="hidden rounded-lg border border-transparent px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border)] hover:bg-[var(--surface)] sm:inline-flex"
          >
            Analytics
          </Link>
        </nav>
        <div className="flex-1" />
        <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
          Yu-Gi-Oh!{activeDeck !== null ? ` · ${activeDeck.format.toUpperCase()}` : ''}
        </span>
        <p
          role="status"
          aria-live="polite"
          className="max-w-56 truncate text-xs text-[var(--text-muted)]"
        >
          {announcement}
        </p>
      </header>

      {storageWarning !== null ? (
        <div
          role="alert"
          className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
        >
          {storageWarning}
        </div>
      ) : null}

      <DeckManagerBar
        decks={decks}
        activeDeck={activeDeck}
        counts={counts}
        canUndo={canUndo}
        canRedo={canRedo}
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
        onSortMain={async (by) => {
          await sortDeckZone('main', cardIndex, by);
        }}
        onUndo={undo}
        onRedo={redo}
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

      {isDesktop ? (
        <Tabs.Root
          value={activeTab === 'search' ? 'deck' : activeTab}
          onValueChange={(value) => {
            setActiveTab(value as 'deck' | 'test-hand' | 'sandbox');
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
            <Tabs.List className="flex gap-2">
              <Tabs.Trigger
                value="deck"
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
              >
                Deck
              </Tabs.Trigger>
              <Tabs.Trigger
                value="test-hand"
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
              >
                Test Hand
              </Tabs.Trigger>
              <Tabs.Trigger
                value="sandbox"
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
              >
                Sandbox
              </Tabs.Trigger>
            </Tabs.List>
            {activeDeck && (
              <Link
                to={`/duel?deckId=${encodeURIComponent(activeDeck.id)}`}
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:underline"
              >
                Solo Duel (Engine)
              </Link>
            )}
          </div>
          <Tabs.Content value="deck">
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <div className="grid gap-4 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)_300px]">
                {searchPanel}
                {editorZones}
                {cardDetailsPanel}
              </div>
            </DndContext>
          </Tabs.Content>
          <Tabs.Content value="test-hand">{testHandContent}</Tabs.Content>
          <Tabs.Content value="sandbox">{sandboxContent}</Tabs.Content>
        </Tabs.Root>
      ) : (
        <Tabs.Root
          value={activeTab}
          onValueChange={(value) => {
            setActiveTab(value as 'deck' | 'search' | 'test-hand' | 'sandbox');
          }}
        >
          <Tabs.List className="mb-3 flex gap-2 border-b border-[var(--border)] pb-2">
            <Tabs.Trigger
              value="deck"
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
            >
              Deck
            </Tabs.Trigger>
            <Tabs.Trigger
              value="search"
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
            >
              Card Search
            </Tabs.Trigger>
            <Tabs.Trigger
              value="test-hand"
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
            >
              Test Hand
            </Tabs.Trigger>
            <Tabs.Trigger
              value="sandbox"
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium data-[state=active]:bg-[var(--accent)] data-[state=active]:text-[var(--accent-text)]"
            >
              Sandbox
            </Tabs.Trigger>
            {activeDeck && (
              <Link
                to={`/duel?deckId=${encodeURIComponent(activeDeck.id)}`}
                className="ml-auto rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:underline"
              >
                Solo Duel (Engine)
              </Link>
            )}
          </Tabs.List>
          <Tabs.Content value="deck">
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <div className="space-y-4">
                {editorZones}
                {cardDetailsPanel}
              </div>
            </DndContext>
          </Tabs.Content>
          <Tabs.Content value="search">
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <div className="space-y-4">
                {searchPanel}
                {cardDetailsPanel}
              </div>
            </DndContext>
          </Tabs.Content>
          <Tabs.Content value="test-hand">{testHandContent}</Tabs.Content>
          <Tabs.Content value="sandbox">{sandboxContent}</Tabs.Content>
        </Tabs.Root>
      )}

      {copyLimitNotice !== null ? (
        <div
          role="alert"
          aria-live="assertive"
          className="copy-limit-toast fixed bottom-4 left-1/2 z-50 flex w-[min(90vw,28rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-lg border border-amber-400/50 bg-[#222635] px-4 py-3 text-sm text-white shadow-xl"
        >
          <span>{copyLimitNotice}</span>
          <button
            type="button"
            aria-label="Close copy limit notice"
            onClick={clearCopyLimitNotice}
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
