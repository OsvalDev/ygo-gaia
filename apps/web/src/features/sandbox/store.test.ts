import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';

import { useSandboxStore } from './store.js';

const DEMO_DECK = {
  id: 'deck-store-test',
  main: [1, 2, 3, 4, 5, 6, 7],
  extra: [100],
};

describe('useSandboxStore', () => {
  beforeEach(() => {
    useSandboxStore.getState().initForDeck(DEMO_DECK, 42);
  });

  it('draws, undoes, redoes, and announces actions', () => {
    const store = useSandboxStore.getState();
    expect(store.history?.present.mainDeck).toHaveLength(7);

    store.dispatch({ type: 'draw', count: 5 }, 'Drew 5 cards.');
    expect(useSandboxStore.getState().history?.present.hand).toHaveLength(5);
    expect(useSandboxStore.getState().announcement).toBe('Drew 5 cards.');

    useSandboxStore.getState().undo();
    expect(useSandboxStore.getState().history?.present.hand).toHaveLength(0);

    useSandboxStore.getState().redo();
    expect(useSandboxStore.getState().history?.present.hand).toHaveLength(5);
  });

  it('saves and replays action logs', async () => {
    useSandboxStore.getState().dispatch({ type: 'draw', count: 5 }, 'Drew 5.');
    useSandboxStore.getState().dispatch({ type: 'adjustLp', delta: -1000 }, 'LP -1000.');

    await useSandboxStore.getState().saveReplay('My Combo');
    const records = useSandboxStore.getState().records;
    const replay = records.find((r) => r.kind === 'replay');
    expect(replay).toBeDefined();

    if (replay?.kind === 'replay') {
      useSandboxStore.getState().startReplay(replay);
      expect(useSandboxStore.getState().replayIndex).toBe(0);
      expect(useSandboxStore.getState().history?.present.hand).toHaveLength(0);

      useSandboxStore.getState().stepReplay(1);
      expect(useSandboxStore.getState().history?.present.hand).toHaveLength(5);

      useSandboxStore.getState().stepReplay(1);
      expect(useSandboxStore.getState().history?.present.utilities.lp).toBe(7000);

      useSandboxStore.getState().exitReplay();
      expect(useSandboxStore.getState().activeReplay).toBeNull();
    }
  });
});
