import {
  applySandboxAction,
  canRedo,
  canUndo,
  createHistory,
  createSandboxState,
  isOk,
  pushHistory,
  redoHistory,
  replayToIndex,
  undoHistory,
  type Deck,
  type SandboxAction,
  type SandboxRecord,
  type SandboxReplay,
  type SandboxSnapshot,
  type SandboxState,
  type UndoHistory,
} from '@ygo-gaia/deck-core';
import { create } from 'zustand';

import {
  deleteSandboxRecord,
  importSandboxRecordForDeck,
  listSandboxRecords,
  saveSandboxRecord,
} from './storage.js';

export interface SandboxStoreState {
  history: UndoHistory<SandboxState> | null;
  initialState: SandboxState | null;
  actionHistory: UndoHistory<SandboxAction[]>;
  selectedInstanceId: string | null;
  records: SandboxRecord[];
  activeReplay: SandboxReplay | null;
  replayIndex: number;
  isReplayPlaying: boolean;
  announcement: string;
  importError: string | null;

  initForDeck: (deck: Pick<Deck, 'id' | 'main' | 'extra'>, seed?: number | string) => void;
  dispatch: (action: SandboxAction, announcementText?: string) => void;
  undo: () => void;
  redo: () => void;
  selectCard: (instanceId: string | null) => void;
  announce: (text: string) => void;
  loadRecords: (deckId: string) => Promise<void>;
  saveSnapshot: (name: string) => Promise<void>;
  saveReplay: (name: string) => Promise<void>;
  loadSnapshot: (snapshot: SandboxSnapshot) => void;
  deleteRecord: (id: string) => Promise<void>;
  importRecordJson: (raw: string, deckId: string) => Promise<boolean>;
  startReplay: (replay: SandboxReplay) => void;
  stepReplay: (delta: number) => void;
  setReplayIndex: (index: number) => void;
  toggleReplayPlaying: () => void;
  exitReplay: () => void;
}

export const useSandboxStore = create<SandboxStoreState>((set, get) => ({
  history: null,
  initialState: null,
  actionHistory: createHistory<SandboxAction[]>([], 100),
  selectedInstanceId: null,
  records: [],
  activeReplay: null,
  replayIndex: 0,
  isReplayPlaying: false,
  announcement: '',
  importError: null,

  initForDeck: (deck, seed) => {
    const initial = createSandboxState(
      deck,
      seed !== undefined ? { seed, shuffle: true } : { shuffle: true },
    );
    set({
      history: createHistory(initial, 100),
      initialState: initial,
      actionHistory: createHistory<SandboxAction[]>([], 100),
      selectedInstanceId: null,
      activeReplay: null,
      replayIndex: 0,
      isReplayPlaying: false,
      importError: null,
      announcement: `Sandbox initialized for deck with ${String(deck.main.length)} Main and ${String(deck.extra.length)} Extra cards.`,
    });
  },

  dispatch: (action, announcementText) => {
    const { history, actionHistory, activeReplay } = get();
    if (history === null || activeReplay !== null) {
      return;
    }
    const nextState = applySandboxAction(history.present, action);
    if (action.type === 'reset') {
      set({
        history: createHistory(nextState, 100),
        initialState: nextState,
        actionHistory: createHistory<SandboxAction[]>([], 100),
        selectedInstanceId: null,
        announcement: announcementText ?? 'Board reset.',
      });
      return;
    }
    set({
      history: pushHistory(history, nextState),
      actionHistory: pushHistory(actionHistory, [...actionHistory.present, action]),
      announcement: announcementText ?? get().announcement,
    });
  },

  undo: () => {
    const { history, actionHistory, activeReplay } = get();
    if (history === null || activeReplay !== null || !canUndo(history)) {
      return;
    }
    set({
      history: undoHistory(history),
      actionHistory: undoHistory(actionHistory),
      selectedInstanceId: null,
      announcement: 'Undid last sandbox action.',
    });
  },

  redo: () => {
    const { history, actionHistory, activeReplay } = get();
    if (history === null || activeReplay !== null || !canRedo(history)) {
      return;
    }
    set({
      history: redoHistory(history),
      actionHistory: redoHistory(actionHistory),
      selectedInstanceId: null,
      announcement: 'Redid sandbox action.',
    });
  },

  selectCard: (instanceId) => {
    set({ selectedInstanceId: instanceId });
  },

  announce: (text) => {
    set({ announcement: text });
  },

  loadRecords: async (deckId) => {
    const records = await listSandboxRecords(deckId);
    set({ records });
  },

  saveSnapshot: async (name) => {
    const { history } = get();
    if (history === null) {
      return;
    }
    const now = new Date().toISOString();
    const record: SandboxSnapshot = {
      id: `snapshot-${String(Date.now())}`,
      deckId: history.present.deckId,
      kind: 'snapshot',
      name: name.trim() || `Snapshot ${now.slice(11, 19)}`,
      state: history.present,
      createdAt: now,
      updatedAt: now,
    };
    await saveSandboxRecord(record);
    const records = await listSandboxRecords(history.present.deckId);
    set({ records, announcement: `Saved snapshot "${record.name}".` });
  },

  saveReplay: async (name) => {
    const { initialState, actionHistory } = get();
    if (initialState === null) {
      return;
    }
    const now = new Date().toISOString();
    const record: SandboxReplay = {
      id: `replay-${String(Date.now())}`,
      deckId: initialState.deckId,
      kind: 'replay',
      name: name.trim() || `Replay ${now.slice(11, 19)}`,
      initialState,
      actions: [...actionHistory.present],
      createdAt: now,
      updatedAt: now,
    };
    await saveSandboxRecord(record);
    const records = await listSandboxRecords(initialState.deckId);
    set({ records, announcement: `Saved replay "${record.name}".` });
  },

  loadSnapshot: (snapshot) => {
    set({
      history: createHistory(snapshot.state, 100),
      initialState: snapshot.state,
      actionHistory: createHistory<SandboxAction[]>([], 100),
      selectedInstanceId: null,
      activeReplay: null,
      replayIndex: 0,
      isReplayPlaying: false,
      announcement: `Loaded snapshot "${snapshot.name}".`,
    });
  },

  deleteRecord: async (id) => {
    const { history } = get();
    await deleteSandboxRecord(id);
    if (history !== null) {
      const records = await listSandboxRecords(history.present.deckId);
      set({ records, announcement: 'Deleted saved sandbox record.' });
    }
  },

  importRecordJson: async (raw, deckId) => {
    const result = importSandboxRecordForDeck(raw, deckId);
    if (!isOk(result)) {
      set({ importError: result.error.message });
      return false;
    }
    await saveSandboxRecord(result.value);
    const records = await listSandboxRecords(deckId);
    set({
      records,
      importError: null,
      announcement: `Imported ${result.value.kind} "${result.value.name}".`,
    });
    return true;
  },

  startReplay: (replay) => {
    set({
      activeReplay: replay,
      replayIndex: 0,
      isReplayPlaying: false,
      selectedInstanceId: null,
      history: createHistory(replay.initialState, 100),
      announcement: `Started replay "${replay.name}" (${String(replay.actions.length)} steps).`,
    });
  },

  stepReplay: (delta) => {
    const { activeReplay, replayIndex } = get();
    if (activeReplay === null) {
      return;
    }
    const nextIdx = Math.max(0, Math.min(replayIndex + delta, activeReplay.actions.length));
    const nextState = replayToIndex(activeReplay.initialState, activeReplay.actions, nextIdx);
    set({
      replayIndex: nextIdx,
      isReplayPlaying: nextIdx >= activeReplay.actions.length ? false : get().isReplayPlaying,
      history: createHistory(nextState, 100),
      announcement: `Replay step ${String(nextIdx)} of ${String(activeReplay.actions.length)}.`,
    });
  },

  setReplayIndex: (index) => {
    const { activeReplay } = get();
    if (activeReplay === null) {
      return;
    }
    const clamped = Math.max(0, Math.min(index, activeReplay.actions.length));
    const nextState = replayToIndex(activeReplay.initialState, activeReplay.actions, clamped);
    set({
      replayIndex: clamped,
      history: createHistory(nextState, 100),
    });
  },

  toggleReplayPlaying: () => {
    const { activeReplay, replayIndex, isReplayPlaying } = get();
    if (activeReplay === null) {
      return;
    }
    if (!isReplayPlaying && replayIndex >= activeReplay.actions.length) {
      set({
        replayIndex: 0,
        isReplayPlaying: true,
        history: createHistory(activeReplay.initialState, 100),
      });
      return;
    }
    set({ isReplayPlaying: !isReplayPlaying });
  },

  exitReplay: () => {
    set({
      activeReplay: null,
      replayIndex: 0,
      isReplayPlaying: false,
      announcement: 'Exited replay mode.',
    });
  },
}));
