import 'fake-indexeddb/auto';
import { createEmptyDeck, createSandboxState, type SandboxSnapshot } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import { createYgoGaiaDb, resetLocalCatalogDb } from './db.js';

describe('YgoGaiaDb v2', () => {
  it('preserves user decks when resetLocalCatalogDb clears cards and meta', async () => {
    const database = createYgoGaiaDb(`ygo-gaia-test-${String(Date.now())}`);
    const deck = createEmptyDeck({ id: 'deck-1', name: 'My Saved Deck' });
    await database.decks.put(deck);
    await database.meta.put({
      key: 'manifest',
      syncedAt: '2026-12-01T00:00:00Z',
      manifest: {
        version: 'v1',
        generatedAt: '2026-12-01T00:00:00Z',
        cardCount: 0,
        sha256: 'abc',
        cardsUrl: 'cards.json',
        imagesBaseUrl: 'images',
        upstream: { babelCdbSha: 'a', lfListsSha: 'b' },
      },
    });

    await resetLocalCatalogDb(database);

    expect(await database.meta.get('manifest')).toBeUndefined();
    expect(await database.decks.get('deck-1')).toEqual(deck);
    database.close();
  });

  it('stores and retrieves sandboxRecords in v4 without affecting decks', async () => {
    const database = createYgoGaiaDb(`ygo-gaia-v4-${String(Date.now())}`);
    const snapshot: SandboxSnapshot = {
      id: 'snap-1',
      deckId: 'deck-1',
      kind: 'snapshot',
      name: 'Opening board',
      state: createSandboxState({ id: 'deck-1', main: [101], extra: [] }, { seed: 7 }),
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };
    await database.sandboxRecords.put(snapshot);
    expect(await database.sandboxRecords.get('snap-1')).toEqual(snapshot);
    database.close();
  });
});
