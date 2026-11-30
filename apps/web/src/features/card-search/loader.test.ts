import 'fake-indexeddb/auto';

import type { CardManifest, CardsPayload } from '@ygo-gaia/deck-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import fixtureCardsJson from '../../../../../packages/card-data/fixtures/cards.fixture.json';
import fixtureManifestJson from '../../../../../packages/card-data/fixtures/manifest.fixture.json';
import { createYgoGaiaDb, type YgoGaiaDb } from '../../lib/db.js';

import {
  loadCardCatalog,
  resetLocalCatalogDb,
  resolveAssetUrl,
  type CatalogLoadSnapshot,
  type CatalogStorageError,
} from './loader.js';

const FIXTURE_CARDS_PAYLOAD = fixtureCardsJson as CardsPayload;
const FIXTURE_MANIFEST: CardManifest = fixtureManifestJson;

const dbsToClose: YgoGaiaDb[] = [];

function createTestDb(suffix: string): YgoGaiaDb {
  const database = createYgoGaiaDb(`ygo-gaia-test-${suffix}-${String(Date.now())}`);
  dbsToClose.push(database);
  return database;
}

afterEach(() => {
  for (const database of dbsToClose.splice(0, dbsToClose.length)) {
    database.close();
  }
});

describe('Card catalog loader (stale-while-revalidate + IndexedDB)', () => {
  it('resolves asset URLs with or without VITE_ASSET_ORIGIN', () => {
    expect(resolveAssetUrl('manifest.json', 'https://pub-test.r2.dev/')).toBe(
      'https://pub-test.r2.dev/manifest.json',
    );
    expect(resolveAssetUrl('/data/cards.json', '')).toBe('/data/cards.json');
  });

  it('hydrates IndexedDB from network, verifies sha256, and serves stale cache offline', async () => {
    const database = createTestDb('swr');
    const snapshots: CatalogLoadSnapshot[] = [];
    const errors: CatalogStorageError[] = [];

    const onlineFetch = vi.fn<typeof fetch>((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('manifest.json')) {
        return Promise.resolve(new Response(JSON.stringify(FIXTURE_MANIFEST), { status: 200 }));
      }
      if (url.endsWith(FIXTURE_MANIFEST.cardsUrl)) {
        return Promise.resolve(
          new Response(JSON.stringify(FIXTURE_CARDS_PAYLOAD), { status: 200 }),
        );
      }
      return Promise.resolve(new Response('Not found', { status: 404 }));
    });

    await loadCardCatalog({
      database,
      assetOrigin: 'https://assets.example.test',
      fetchImpl: onlineFetch,
      onData: (snapshot) => snapshots.push(snapshot),
      onError: (err) => errors.push(err),
    });

    expect(errors).toHaveLength(0);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]?.source).toBe('network');
    expect(snapshots[0]?.cards).toHaveLength(FIXTURE_CARDS_PAYLOAD.cards.length);

    // Offline reload: should emit cached data immediately and fall back cleanly when network fails
    const offlineSnapshots: CatalogLoadSnapshot[] = [];
    const offlineErrors: CatalogStorageError[] = [];
    const offlineFetch = vi.fn<typeof fetch>(() => Promise.reject(new Error('Network offline')));

    await loadCardCatalog({
      database,
      assetOrigin: 'https://assets.example.test',
      fetchImpl: offlineFetch,
      onData: (snapshot) => offlineSnapshots.push(snapshot),
      onError: (err) => offlineErrors.push(err),
    });

    expect(offlineErrors).toHaveLength(0);
    expect(offlineSnapshots).toHaveLength(2);
    expect(offlineSnapshots[0]?.source).toBe('cache');
    expect(offlineSnapshots[0]?.isRefreshing).toBe(true);
    expect(offlineSnapshots[1]?.source).toBe('cache');
    expect(offlineSnapshots[1]?.isRefreshing).toBe(false);
    expect(offlineSnapshots[1]?.staleError).toContain('Network offline');
    expect(offlineSnapshots[1]?.cards).toHaveLength(FIXTURE_CARDS_PAYLOAD.cards.length);
  });

  it('reports storage-corrupted when IndexedDB read fails and recovers via resetLocalCatalogDb', async () => {
    const database = createTestDb('corrupt');
    const errors: CatalogStorageError[] = [];

    const spy = vi
      .spyOn(database.meta, 'get')
      .mockRejectedValueOnce(new Error('IndexedDB corrupt'));

    await loadCardCatalog({
      database,
      assetOrigin: '',
      fetchImpl: vi.fn<typeof fetch>(),
      onData: () => undefined,
      onError: (err) => errors.push(err),
    });

    spy.mockRestore();
    expect(errors).toEqual([{ kind: 'storage-corrupted', message: 'IndexedDB corrupt' }]);

    await resetLocalCatalogDb(database);
    expect(await database.cards.count()).toBe(0);
  });
});
