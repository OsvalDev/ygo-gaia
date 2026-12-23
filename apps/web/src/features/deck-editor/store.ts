import {
  addCardToDeck,
  canRedo,
  canUndo,
  createEmptyDeck,
  createHistory,
  getFormatRules,
  moveCardBetweenZones,
  pushHistory,
  redoHistory,
  removeCardFromDeck,
  resolveDefaultZone,
  reorderZone,
  sortZone,
  undoHistory,
  type Card,
  type Deck,
  type DeckFormat,
  type DeckLists,
  type DeckSortBy,
  type DeckZone,
  type ProbabilityGroup,
  type UndoHistory,
} from '@ygo-gaia/deck-core';
import { create } from 'zustand';

import type { YgoGaiaDb } from '../../lib/db.js';

import { DEMO_DECK_TEMPLATES } from './demoDecks.js';
import {
  deleteDeckRecord,
  loadAllDecks,
  parseDecksBackup,
  saveAllDecks,
  saveDeckRecord,
} from './storage.js';

export interface DeckEditorState {
  decks: Deck[];
  activeDeckId: string | null;
  history: UndoHistory<Deck> | null;
  lastDeletedDeck: Deck | null;
  highlightedCardIds: number[];
  storageWarning: string | null;
  announcement: string;
  copyLimitNotice: string | null;
  hydrated: boolean;
  canUndo: () => boolean;
  canRedo: () => boolean;
  getActiveDeck: () => Deck | null;
  hydrate: (database?: YgoGaiaDb) => Promise<void>;
  createDeck: (name: string, format?: DeckFormat, database?: YgoGaiaDb) => Promise<Deck>;
  selectDeck: (deckId: string) => void;
  renameDeck: (deckId: string, name: string, database?: YgoGaiaDb) => Promise<void>;
  duplicateDeck: (deckId: string, database?: YgoGaiaDb) => Promise<void>;
  deleteDeck: (deckId: string, database?: YgoGaiaDb) => Promise<void>;
  undoDeleteDeck: (database?: YgoGaiaDb) => Promise<void>;
  setFormat: (format: DeckFormat, database?: YgoGaiaDb) => Promise<void>;
  addCard: (
    card: Card,
    targetZone?: DeckZone,
    database?: YgoGaiaDb,
    cardIndex?: ReadonlyMap<number, Card>,
  ) => Promise<boolean>;
  clearCopyLimitNotice: () => void;
  removeCard: (
    zone: DeckZone,
    index: number,
    cardName?: string,
    database?: YgoGaiaDb,
  ) => Promise<void>;
  moveCard: (
    fromZone: DeckZone,
    fromIndex: number,
    toZone: DeckZone,
    toIndex?: number,
    cardName?: string,
    database?: YgoGaiaDb,
  ) => Promise<void>;
  reorderCard: (
    zone: DeckZone,
    fromIndex: number,
    toIndex: number,
    cardName?: string,
    database?: YgoGaiaDb,
  ) => Promise<void>;
  saveActiveDeck: (database?: YgoGaiaDb) => Promise<boolean>;
  sortDeckZone: (
    zone: DeckZone,
    cardIndex: ReadonlyMap<number, Card>,
    sortBy: DeckSortBy,
    database?: YgoGaiaDb,
  ) => Promise<void>;
  undo: (database?: YgoGaiaDb) => Promise<void>;
  redo: (database?: YgoGaiaDb) => Promise<void>;
  loadDemoDeck: (templateKey: string, database?: YgoGaiaDb) => Promise<void>;
  restoreBackup: (rawJson: string, database?: YgoGaiaDb) => Promise<boolean>;
  applyImportedDeck: (
    lists: DeckLists,
    mode: 'new' | 'replace',
    name?: string,
    database?: YgoGaiaDb,
  ) => Promise<void>;
  setHighlightedCardIds: (cardIds: number[]) => void;
  setProbabilityGroups: (groups: ProbabilityGroup[], database?: YgoGaiaDb) => Promise<void>;
  announce: (message: string) => void;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `deck-${String(Date.now())}-${String(Math.random()).slice(2, 8)}`;
}

async function persistDeck(
  deck: Deck,
  setWarning: (msg: string | null) => void,
  database?: YgoGaiaDb,
): Promise<void> {
  const res = await saveDeckRecord(deck, database);
  setWarning(res.ok ? null : res.error);
}

export const useDeckEditorStore = create<DeckEditorState>((set, get) => {
  const applyDeckEdit = async (
    nextDeck: Deck,
    announcement: string,
    database?: YgoGaiaDb,
  ): Promise<void> => {
    const state = get();
    const nextHistory =
      state.history !== null ? pushHistory(state.history, nextDeck) : createHistory(nextDeck, 100);
    set({
      decks: state.decks.map((d) => (d.id === nextDeck.id ? nextDeck : d)),
      history: nextHistory,
      announcement,
      highlightedCardIds: [],
      copyLimitNotice: null,
    });
    await persistDeck(
      nextDeck,
      (msg) => {
        set({ storageWarning: msg });
      },
      database,
    );
  };

  return {
    decks: [],
    activeDeckId: null,
    history: null,
    lastDeletedDeck: null,
    highlightedCardIds: [],
    storageWarning: null,
    announcement: '',
    copyLimitNotice: null,
    hydrated: false,

    canUndo: () => {
      const h = get().history;
      return h !== null && canUndo(h);
    },

    canRedo: () => {
      const h = get().history;
      return h !== null && canRedo(h);
    },

    getActiveDeck: () => {
      const { decks, activeDeckId } = get();
      if (activeDeckId === null) {
        return null;
      }
      return decks.find((d) => d.id === activeDeckId) ?? null;
    },

    hydrate: async (database) => {
      const res = await loadAllDecks(database);
      if (!res.ok) {
        set({ hydrated: true, storageWarning: res.error });
        return;
      }
      const decks = res.value;
      const first = decks[0] ?? null;
      set({
        decks,
        activeDeckId: first?.id ?? null,
        history: first !== null ? createHistory(first, 100) : null,
        hydrated: true,
        storageWarning: null,
      });
    },

    createDeck: async (name, format = 'tcg', database) => {
      const trimmed = name.trim() || 'Untitled Deck';
      const deck = createEmptyDeck({ id: generateId(), name: trimmed, format });
      const decks = [deck, ...get().decks];
      set({
        decks,
        activeDeckId: deck.id,
        history: createHistory(deck, 100),
        copyLimitNotice: null,
        announcement: `Created deck "${deck.name}".`,
        highlightedCardIds: [],
      });
      await persistDeck(
        deck,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
      return deck;
    },

    selectDeck: (deckId) => {
      const target = get().decks.find((d) => d.id === deckId);
      if (target === undefined) {
        return;
      }
      set({
        activeDeckId: target.id,
        history: createHistory(target, 100),
        highlightedCardIds: [],
        copyLimitNotice: null,
        announcement: `Selected deck "${target.name}".`,
      });
    },

    renameDeck: async (deckId, name, database) => {
      const trimmed = name.trim();
      if (trimmed.length === 0) {
        return;
      }
      const target = get().decks.find((d) => d.id === deckId);
      if (target === undefined) {
        return;
      }
      const updated: Deck = { ...target, name: trimmed, updatedAt: new Date().toISOString() };
      if (get().activeDeckId === deckId) {
        await applyDeckEdit(updated, `Renamed deck to "${trimmed}".`, database);
      } else {
        set((state) => ({
          decks: state.decks.map((d) => (d.id === deckId ? updated : d)),
          announcement: `Renamed deck to "${trimmed}".`,
        }));
        await persistDeck(
          updated,
          (msg) => {
            set({ storageWarning: msg });
          },
          database,
        );
      }
    },

    duplicateDeck: async (deckId, database) => {
      const source = get().decks.find((d) => d.id === deckId);
      if (source === undefined) {
        return;
      }
      const now = new Date().toISOString();
      const copy: Deck = {
        ...source,
        id: generateId(),
        name: `${source.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
        main: [...source.main],
        extra: [...source.extra],
        side: [...source.side],
        ...(source.probabilityGroups !== undefined
          ? {
              probabilityGroups: source.probabilityGroups.map((g) => ({
                ...g,
                cardIds: [...g.cardIds],
              })),
            }
          : {}),
      };
      set((state) => ({
        decks: [copy, ...state.decks],
        activeDeckId: copy.id,
        history: createHistory(copy, 100),
        copyLimitNotice: null,
        announcement: `Duplicated deck as "${copy.name}".`,
      }));
      await persistDeck(
        copy,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
    },

    deleteDeck: async (deckId, database) => {
      const target = get().decks.find((d) => d.id === deckId);
      if (target === undefined) {
        return;
      }
      const remaining = get().decks.filter((d) => d.id !== deckId);
      const nextActive =
        get().activeDeckId === deckId ? (remaining[0] ?? null) : get().getActiveDeck();
      set({
        decks: remaining,
        activeDeckId: nextActive?.id ?? null,
        history: nextActive !== null ? createHistory(nextActive, 100) : null,
        lastDeletedDeck: target,
        highlightedCardIds: [],
        copyLimitNotice: null,
        announcement: `Deleted deck "${target.name}".`,
      });
      const res = await deleteDeckRecord(deckId, database);
      set({ storageWarning: res.ok ? null : res.error });
    },

    undoDeleteDeck: async (database) => {
      const deleted = get().lastDeletedDeck;
      if (deleted === null) {
        return;
      }
      set((state) => ({
        decks: [deleted, ...state.decks],
        activeDeckId: deleted.id,
        history: createHistory(deleted, 100),
        lastDeletedDeck: null,
        copyLimitNotice: null,
        announcement: `Restored deleted deck "${deleted.name}".`,
      }));
      await persistDeck(
        deleted,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
    },

    setFormat: async (format, database) => {
      const active = get().getActiveDeck();
      if (active === null || active.format === format) {
        return;
      }
      const updated: Deck = { ...active, format, updatedAt: new Date().toISOString() };
      await applyDeckEdit(updated, `Switched format to ${format.toUpperCase()}.`, database);
    },

    addCard: async (card, targetZone, database, cardIndex) => {
      let active = get().getActiveDeck();
      if (active === null) {
        active = await get().createDeck('New Deck', 'tcg', database);
      }
      const maxCopiesByBanlist = {
        forbidden: 0,
        limited: 1,
        'semi-limited': 2,
        unlimited: 3,
      } as const;
      const maxCopies = Math.min(
        getFormatRules(active.format).maxCopies,
        maxCopiesByBanlist[card.banlist[active.format]],
      );
      const copyLimitMessage =
        maxCopies === 0
          ? `Cannot add "${card.name}": it is forbidden in ${active.format.toUpperCase()}.`
          : `Se alcanzó el límite de ${String(maxCopies)} cartas de "${card.name}" en el deck.`;
      const existingCount = [...active.main, ...active.extra, ...active.side].reduce(
        (count, cardId) =>
          count +
          Number(
            cardId === card.id ||
              (cardIndex !== undefined && cardIndex.get(cardId)?.name === card.name),
          ),
        0,
      );
      if (existingCount >= maxCopies) {
        set({ announcement: copyLimitMessage, copyLimitNotice: copyLimitMessage });
        return false;
      }
      const res = addCardToDeck(active, card, targetZone);
      if (!res.ok) {
        const message =
          res.error === 'token-not-allowed'
            ? `Cannot add "${card.name}": Token cards are not allowed in decks.`
            : `Cannot add "${card.name}": the ${targetZone ?? resolveDefaultZone(card)} deck is full.`;
        set({
          announcement: message,
          copyLimitNotice: message,
        });
        return false;
      }
      set({ copyLimitNotice: null });
      const addedZone =
        targetZone ?? (res.value.extra.length > active.extra.length ? 'extra' : 'main');
      await applyDeckEdit(res.value, `Added ${card.name} to ${addedZone}.`, database);
      if (existingCount + 1 === maxCopies) {
        set({ copyLimitNotice: copyLimitMessage });
      }
      return true;
    },

    removeCard: async (zone, index, cardName, database) => {
      const active = get().getActiveDeck();
      if (active === null) {
        return;
      }
      const res = removeCardFromDeck(active, zone, index);
      if (!res.ok) {
        return;
      }
      await applyDeckEdit(res.value, `Removed ${cardName ?? 'card'} from ${zone}.`, database);
    },

    moveCard: async (fromZone, fromIndex, toZone, toIndex, cardName, database) => {
      const active = get().getActiveDeck();
      if (active === null) {
        return;
      }
      const res = moveCardBetweenZones(active, fromZone, fromIndex, toZone, toIndex);
      if (!res.ok) {
        if (res.error === 'zone-full') {
          const message = `Cannot move the card: the ${toZone} deck is full.`;
          set({ announcement: message, copyLimitNotice: message });
        }
        return;
      }
      await applyDeckEdit(
        res.value,
        `Moved ${cardName ?? 'card'} from ${fromZone} to ${toZone}.`,
        database,
      );
    },

    reorderCard: async (zone, fromIndex, toIndex, cardName, database) => {
      const active = get().getActiveDeck();
      if (active === null) {
        return;
      }
      const res = reorderZone(active, zone, fromIndex, toIndex);
      if (!res.ok) {
        return;
      }
      await applyDeckEdit(
        res.value,
        `Reordered ${cardName ?? 'card'} in ${zone} to position ${String(toIndex + 1)}.`,
        database,
      );
    },

    saveActiveDeck: async (database) => {
      const active = get().getActiveDeck();
      if (active === null) {
        return false;
      }
      const res = await saveDeckRecord(active, database);
      set({
        storageWarning: res.ok ? null : res.error,
        announcement: res.ok ? `Saved deck "${active.name}".` : res.error,
      });
      return res.ok;
    },

    sortDeckZone: async (zone, cardIndex, sortBy, database) => {
      const active = get().getActiveDeck();
      if (active === null) {
        return;
      }
      const sorted = sortZone(active, zone, cardIndex, sortBy);
      await applyDeckEdit(sorted, `Sorted ${zone} by ${sortBy}.`, database);
    },

    undo: async (database) => {
      const h = get().history;
      if (h === null || !canUndo(h)) {
        return;
      }
      const nextHistory = undoHistory(h);
      const nextDeck = nextHistory.present;
      set((state) => ({
        decks: state.decks.map((d) => (d.id === nextDeck.id ? nextDeck : d)),
        history: nextHistory,
        announcement: 'Undid last deck change.',
      }));
      await persistDeck(
        nextDeck,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
    },

    redo: async (database) => {
      const h = get().history;
      if (h === null || !canRedo(h)) {
        return;
      }
      const nextHistory = redoHistory(h);
      const nextDeck = nextHistory.present;
      set((state) => ({
        decks: state.decks.map((d) => (d.id === nextDeck.id ? nextDeck : d)),
        history: nextHistory,
        announcement: 'Redid deck change.',
      }));
      await persistDeck(
        nextDeck,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
    },

    loadDemoDeck: async (templateKey, database) => {
      const template = DEMO_DECK_TEMPLATES.find((t) => t.key === templateKey);
      if (template === undefined) {
        return;
      }
      const deck = template.createDeck(generateId());
      set((state) => ({
        decks: [deck, ...state.decks],
        activeDeckId: deck.id,
        history: createHistory(deck, 100),
        copyLimitNotice: null,
        announcement: `Loaded demo deck "${deck.name}".`,
      }));
      await persistDeck(
        deck,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
    },

    restoreBackup: async (rawJson, database) => {
      const parsed = parseDecksBackup(rawJson);
      if (!parsed.ok) {
        set({ announcement: parsed.error });
        return false;
      }
      const existingById = new Map<string, Deck>();
      for (const d of get().decks) {
        existingById.set(d.id, d);
      }
      for (const incoming of parsed.value) {
        existingById.set(incoming.id, incoming);
      }
      const merged = Array.from(existingById.values()).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      const first = merged[0] ?? null;
      set({
        decks: merged,
        activeDeckId: first?.id ?? null,
        history: first !== null ? createHistory(first, 100) : null,
        copyLimitNotice: null,
        announcement: `Restored ${String(parsed.value.length)} deck(s) from backup.`,
      });
      const saveRes = await saveAllDecks(parsed.value, database);
      set({ storageWarning: saveRes.ok ? null : saveRes.error });
      return true;
    },

    applyImportedDeck: async (lists, mode, name, database) => {
      const now = new Date().toISOString();
      if (mode === 'replace') {
        const active = get().getActiveDeck();
        if (active !== null) {
          const replaced: Deck = {
            ...active,
            updatedAt: now,
            main: [...lists.main],
            extra: [...lists.extra],
            side: [...lists.side],
          };
          await applyDeckEdit(replaced, `Replaced "${active.name}" with imported deck.`, database);
          return;
        }
      }

      const deck: Deck = {
        id: generateId(),
        name: name?.trim() || 'Imported Deck',
        format: 'tcg',
        createdAt: now,
        updatedAt: now,
        main: [...lists.main],
        extra: [...lists.extra],
        side: [...lists.side],
      };
      set((state) => ({
        decks: [deck, ...state.decks],
        activeDeckId: deck.id,
        history: createHistory(deck, 100),
        copyLimitNotice: null,
        announcement: `Imported deck "${deck.name}".`,
      }));
      await persistDeck(
        deck,
        (msg) => {
          set({ storageWarning: msg });
        },
        database,
      );
    },

    setHighlightedCardIds: (cardIds) => {
      set({ highlightedCardIds: cardIds });
    },

    setProbabilityGroups: async (groups, database) => {
      const active = get().getActiveDeck();
      if (active === null) {
        return;
      }
      const nextDeck: Deck = {
        ...active,
        updatedAt: new Date().toISOString(),
        probabilityGroups: groups.map((g) => ({
          id: g.id,
          name: g.name,
          minCount: g.minCount,
          cardIds: [...g.cardIds],
        })),
      };
      await applyDeckEdit(
        nextDeck,
        `Updated probability groups (${String(groups.length)}).`,
        database,
      );
    },

    announce: (message) => {
      set({ announcement: message });
    },

    clearCopyLimitNotice: () => {
      set({ copyLimitNotice: null });
    },
  };
});
