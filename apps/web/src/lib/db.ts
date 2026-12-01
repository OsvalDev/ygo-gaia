import type { Card, CardManifest, Deck, SandboxRecord } from '@ygo-gaia/deck-core';
import Dexie, { type EntityTable } from 'dexie';

export interface CatalogMetaRecord {
  key: 'manifest';
  manifest: CardManifest;
  syncedAt: string;
}

export class YgoGaiaDb extends Dexie {
  cards!: EntityTable<Card, 'id'>;
  meta!: EntityTable<CatalogMetaRecord, 'key'>;
  decks!: EntityTable<Deck, 'id'>;
  sandboxRecords!: EntityTable<SandboxRecord, 'id'>;

  constructor(name = 'ygo-gaia') {
    super(name);
    this.version(1).stores({
      cards: 'id, name, frameType',
      meta: 'key',
    });
    this.version(2).stores({
      cards: 'id, name, frameType',
      meta: 'key',
      decks: 'id, name, format, updatedAt',
    });
    this.version(3).stores({
      cards: 'id, name, frameType',
      meta: 'key',
      decks: 'id, name, format, updatedAt',
    });
    this.version(4).stores({
      cards: 'id, name, frameType',
      meta: 'key',
      decks: 'id, name, format, updatedAt',
      sandboxRecords: 'id, deckId, kind, updatedAt',
    });
  }
}

export const db = new YgoGaiaDb();

export function createYgoGaiaDb(name: string): YgoGaiaDb {
  return new YgoGaiaDb(name);
}

/** Clears only cached catalog tables (`cards` and `meta`) so user decks are never lost. */
export async function resetLocalCatalogDb(database: YgoGaiaDb = db): Promise<void> {
  try {
    await database.transaction('rw', database.cards, database.meta, async () => {
      await database.cards.clear();
      await database.meta.clear();
    });
  } catch {
    database.close();
    await Dexie.delete(database.name);
    await database.open();
  }
}
