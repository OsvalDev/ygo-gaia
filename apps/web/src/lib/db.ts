import type { Card, CardManifest } from '@ygo-gaia/deck-core';
import Dexie, { type EntityTable } from 'dexie';

export interface CatalogMetaRecord {
  key: 'manifest';
  manifest: CardManifest;
  syncedAt: string;
}

export class YgoGaiaDb extends Dexie {
  cards!: EntityTable<Card, 'id'>;
  meta!: EntityTable<CatalogMetaRecord, 'key'>;

  constructor(name = 'ygo-gaia') {
    super(name);
    this.version(1).stores({
      cards: 'id, name, frameType',
      meta: 'key',
    });
  }
}

export const db = new YgoGaiaDb();

export function createYgoGaiaDb(name: string): YgoGaiaDb {
  return new YgoGaiaDb(name);
}

export async function resetLocalCatalogDb(database: YgoGaiaDb = db): Promise<void> {
  database.close();
  await Dexie.delete(database.name);
  await database.open();
}
