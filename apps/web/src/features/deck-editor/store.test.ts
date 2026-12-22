import 'fake-indexeddb/auto';
import type { Card } from '@ygo-gaia/deck-core';
import { beforeEach, describe, expect, it } from 'vitest';

import { createYgoGaiaDb } from '../../lib/db.js';

import { exportDecksBackup } from './storage.js';
import { useDeckEditorStore } from './store.js';

function makeCard(id: number, overrides: Partial<Card> = {}): Card {
  return {
    id,
    alias: null,
    name: `Card ${String(id)}`,
    desc: '',
    typeFlags: ['Monster'],
    frameType: 'effect',
    isToken: false,
    formatLegality: 'tcg-ocg',
    attribute: 'DARK',
    race: 'Warrior',
    level: 4,
    rank: null,
    linkRating: null,
    linkMarkers: [],
    pendulumScale: null,
    atk: 1800,
    def: 1200,
    archetypes: [],
    banlist: { tcg: 'unlimited', ocg: 'unlimited' },
    image: { small: null, large: null, cropped: null },
    ...overrides,
  };
}

describe('useDeckEditorStore', () => {
  beforeEach(() => {
    useDeckEditorStore.setState({
      decks: [],
      activeDeckId: null,
      history: null,
      lastDeletedDeck: null,
      highlightedCardIds: [],
      storageWarning: null,
      announcement: '',
      copyLimitNotice: null,
      hydrated: false,
    });
  });

  it('creates, edits, undoes/redoes, rejects Tokens, and supports delete + undoDelete', async () => {
    const db = createYgoGaiaDb(`store-test-${String(Date.now())}`);
    const store = useDeckEditorStore.getState();

    await store.hydrate(db);
    const created = await store.createDeck('Hero Deck', 'tcg', db);
    expect(useDeckEditorStore.getState().activeDeckId).toBe(created.id);

    const token = makeCard(73915052, { name: 'Sheep Token', frameType: 'token', isToken: true });
    expect(await useDeckEditorStore.getState().addCard(token, undefined, db)).toBe(false);
    expect(useDeckEditorStore.getState().announcement).toContain('Token');

    const dragon = makeCard(89631139, { name: 'Blue-Eyes White Dragon', frameType: 'normal' });
    expect(await useDeckEditorStore.getState().addCard(dragon, undefined, db)).toBe(true);
    expect(useDeckEditorStore.getState().getActiveDeck()?.main).toEqual([89631139]);

    await useDeckEditorStore.getState().undo(db);
    expect(useDeckEditorStore.getState().getActiveDeck()?.main).toEqual([]);
    await useDeckEditorStore.getState().redo(db);
    expect(useDeckEditorStore.getState().getActiveDeck()?.main).toEqual([89631139]);

    await useDeckEditorStore
      .getState()
      .setProbabilityGroups([{ id: 'g1', name: 'Starters', minCount: 1, cardIds: [89631139] }], db);
    expect(useDeckEditorStore.getState().getActiveDeck()?.probabilityGroups).toHaveLength(1);

    await useDeckEditorStore.getState().deleteDeck(created.id, db);
    expect(useDeckEditorStore.getState().decks).toHaveLength(0);
    await useDeckEditorStore.getState().undoDeleteDeck(db);
    expect(useDeckEditorStore.getState().decks).toHaveLength(1);
    db.close();
  });

  it('loads demo decks and restores JSON backups', async () => {
    const db = createYgoGaiaDb(`store-demo-${String(Date.now())}`);
    await useDeckEditorStore.getState().loadDemoDeck('blue-eyes-chaos', db);
    const active = useDeckEditorStore.getState().getActiveDeck();
    expect(active?.main).toHaveLength(40);
    expect(active?.extra).toHaveLength(4);
    expect(active?.side).toHaveLength(3);

    const backupJson = exportDecksBackup(useDeckEditorStore.getState().decks);
    useDeckEditorStore.setState({ decks: [], activeDeckId: null, history: null });
    expect(await useDeckEditorStore.getState().restoreBackup(backupJson, db)).toBe(true);
    expect(useDeckEditorStore.getState().decks).toHaveLength(1);
    db.close();
  });

  it('blocks a fourth same-name card across all deck zones and announces the limit', async () => {
    const db = createYgoGaiaDb(`store-copy-limit-${String(Date.now())}`);
    const first = makeCard(1001, { name: 'Shared Name' });
    const alternate = makeCard(1002, { name: 'Shared Name' });
    const cardIndex = new Map([
      [first.id, first],
      [alternate.id, alternate],
    ]);
    await useDeckEditorStore.getState().createDeck('Copy Limit Deck', 'tcg', db);

    expect(await useDeckEditorStore.getState().addCard(first, 'main', db, cardIndex)).toBe(true);
    expect(useDeckEditorStore.getState().copyLimitNotice).toBeNull();
    expect(await useDeckEditorStore.getState().addCard(alternate, 'side', db, cardIndex)).toBe(
      true,
    );
    expect(await useDeckEditorStore.getState().addCard(first, 'main', db, cardIndex)).toBe(true);
    expect(useDeckEditorStore.getState().copyLimitNotice).toContain('límite de 3');
    expect(await useDeckEditorStore.getState().addCard(alternate, 'side', db, cardIndex)).toBe(
      false,
    );

    const state = useDeckEditorStore.getState();
    expect(state.getActiveDeck()?.main).toHaveLength(2);
    expect(state.getActiveDeck()?.side).toHaveLength(1);
    expect(state.copyLimitNotice).toContain('límite de 3');
    db.close();
  });

  it('blocks additions forbidden or limited by the active format banlist', async () => {
    const db = createYgoGaiaDb(`store-banlist-${String(Date.now())}`);
    const limited = makeCard(2001, {
      name: 'Limited Card',
      banlist: { tcg: 'limited', ocg: 'unlimited' },
    });
    const forbidden = makeCard(2002, {
      name: 'Forbidden Card',
      banlist: { tcg: 'forbidden', ocg: 'unlimited' },
    });
    await useDeckEditorStore.getState().createDeck('Banlist Deck', 'tcg', db);

    expect(await useDeckEditorStore.getState().addCard(limited, 'main', db)).toBe(true);
    expect(await useDeckEditorStore.getState().addCard(limited, 'main', db)).toBe(false);
    expect(useDeckEditorStore.getState().announcement).toContain('límite de 1');
    expect(await useDeckEditorStore.getState().addCard(forbidden, 'main', db)).toBe(false);
    expect(useDeckEditorStore.getState().announcement).toContain('forbidden in TCG');
    expect(useDeckEditorStore.getState().getActiveDeck()?.main).toEqual([limited.id]);
    db.close();
  });
});
