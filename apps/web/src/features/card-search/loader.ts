import type { Card, CardManifest, CardsPayload } from '@ygo-gaia/deck-core';

import { db, resetLocalCatalogDb, type YgoGaiaDb } from '../../lib/db.js';

export interface CatalogLoadSnapshot {
  cards: Card[];
  manifest: CardManifest;
  source: 'cache' | 'network';
  isRefreshing: boolean;
  staleError?: string;
}

export interface CatalogStorageError {
  kind: 'storage-corrupted' | 'network-failed';
  message: string;
}

export interface LoadCardCatalogOptions {
  database?: YgoGaiaDb;
  assetOrigin?: string;
  fetchImpl?: typeof fetch;
  onData: (snapshot: CatalogLoadSnapshot) => void;
  onError: (error: CatalogStorageError) => void;
}

export function resolveAssetUrl(relativePath: string, assetOrigin?: string): string {
  const cleanPath = relativePath.replace(/^\/+/u, '');
  const origin = (assetOrigin ?? import.meta.env.VITE_ASSET_ORIGIN ?? '')
    .trim()
    .replace(/\/+$/u, '');
  return origin.length > 0 ? `${origin}/${cleanPath}` : `/${cleanPath}`;
}

export async function verifySha256(
  serializedCards: string,
  expectedSha256: string,
): Promise<boolean> {
  if (typeof crypto === 'undefined' || typeof crypto.subtle === 'undefined') {
    return true;
  }
  const bytes = new TextEncoder().encode(serializedCards);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hex === expectedSha256;
}

function isStorageCorruptionError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const name = error.name;
  return (
    name === 'DatabaseClosedError' ||
    name === 'VersionError' ||
    name === 'DataError' ||
    name === 'UnknownError' ||
    name === 'InvalidStateError' ||
    error.message.toLowerCase().includes('indexeddb')
  );
}

export async function loadCardCatalog(options: LoadCardCatalogOptions): Promise<void> {
  const database = options.database ?? db;
  const fetchImpl = options.fetchImpl ?? fetch;

  let cachedCards: Card[] = [];
  let cachedManifest: CardManifest | null = null;

  try {
    const [metaRecord, storedCards] = await Promise.all([
      database.meta.get('manifest'),
      database.cards.toArray(),
    ]);
    if (metaRecord !== undefined && storedCards.length > 0) {
      cachedManifest = metaRecord.manifest;
      cachedCards = storedCards;
      options.onData({
        cards: cachedCards,
        manifest: cachedManifest,
        source: 'cache',
        isRefreshing: true,
      });
    }
  } catch (error) {
    if (isStorageCorruptionError(error) || error instanceof Error) {
      options.onError({
        kind: 'storage-corrupted',
        message: error instanceof Error ? error.message : 'Local card cache could not be read.',
      });
      return;
    }
  }

  try {
    const manifestResponse = await fetchImpl(resolveAssetUrl('manifest.json', options.assetOrigin));
    if (!manifestResponse.ok) {
      throw new Error(`Manifest fetch failed (${String(manifestResponse.status)})`);
    }
    const remoteManifest = (await manifestResponse.json()) as CardManifest;

    if (cachedManifest !== null && remoteManifest.sha256 === cachedManifest.sha256) {
      const engineChanged =
        JSON.stringify(remoteManifest.engine ?? null) !==
        JSON.stringify(cachedManifest.engine ?? null);
      if (engineChanged) {
        await database.meta.put({
          key: 'manifest',
          manifest: remoteManifest,
          syncedAt: new Date().toISOString(),
        });
      }
      options.onData({
        cards: cachedCards,
        manifest: engineChanged ? remoteManifest : cachedManifest,
        source: 'cache',
        isRefreshing: false,
      });
      return;
    }

    const cardsResponse = await fetchImpl(
      resolveAssetUrl(remoteManifest.cardsUrl, options.assetOrigin),
    );
    if (!cardsResponse.ok) {
      throw new Error(`Cards payload fetch failed (${String(cardsResponse.status)})`);
    }
    const payload = (await cardsResponse.json()) as CardsPayload;
    const isValidHash = await verifySha256(JSON.stringify(payload.cards), remoteManifest.sha256);
    if (!isValidHash) {
      throw new Error('Card catalog sha256 verification failed');
    }

    try {
      await database.transaction('rw', database.cards, database.meta, async () => {
        await database.cards.clear();
        await database.cards.bulkPut(payload.cards);
        await database.meta.put({
          key: 'manifest',
          manifest: remoteManifest,
          syncedAt: new Date().toISOString(),
        });
      });
    } catch (storageError) {
      options.onError({
        kind: 'storage-corrupted',
        message:
          storageError instanceof Error
            ? storageError.message
            : 'Failed to persist card catalog locally.',
      });
      return;
    }

    options.onData({
      cards: payload.cards,
      manifest: remoteManifest,
      source: 'network',
      isRefreshing: false,
    });
  } catch (networkError) {
    const message =
      networkError instanceof Error ? networkError.message : 'Unable to fetch card catalog.';
    if (cachedManifest !== null && cachedCards.length > 0) {
      options.onData({
        cards: cachedCards,
        manifest: cachedManifest,
        source: 'cache',
        isRefreshing: false,
        staleError: message,
      });
      return;
    }
    options.onError({
      kind: 'network-failed',
      message,
    });
  }
}

export { resetLocalCatalogDb };
