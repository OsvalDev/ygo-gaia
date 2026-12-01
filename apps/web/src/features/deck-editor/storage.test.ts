import 'fake-indexeddb/auto';
import { createEmptyDeck, isErr, isOk } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import { createYgoGaiaDb } from '../../lib/db.js';

import {
  deleteDeckRecord,
  exportDecksBackup,
  loadAllDecks,
  parseDecksBackup,
  saveDeckRecord,
} from './storage.js';

describe('deck storage & JSON backup', () => {
  it('saves, loads, and deletes decks in Dexie', async () => {
    const db = createYgoGaiaDb(`deck-storage-${String(Date.now())}`);
    const d1 = {
      ...createEmptyDeck({ id: 'd1', name: 'First', now: '2026-12-01T00:00:00Z' }),
      main: [89631139],
    };
    const d2 = {
      ...createEmptyDeck({ id: 'd2', name: 'Second', now: '2026-12-01T01:00:00Z' }),
      main: [46986414],
    };

    expect(isOk(await saveDeckRecord(d1, db))).toBe(true);
    expect(isOk(await saveDeckRecord(d2, db))).toBe(true);

    const loaded = await loadAllDecks(db);
    expect(isOk(loaded)).toBe(true);
    if (isOk(loaded)) {
      expect(loaded.value.map((d) => d.id)).toEqual(['d2', 'd1']);
    }

    expect(isOk(await deleteDeckRecord('d1', db))).toBe(true);
    const afterDelete = await loadAllDecks(db);
    expect(isOk(afterDelete) && afterDelete.value.map((d) => d.id)).toEqual(['d2']);
    db.close();
  });

  it('AC-4.3: round-trips full JSON backup and rejects malformed backup payloads', () => {
    const deck = {
      ...createEmptyDeck({ id: 'b1', name: 'Backup Deck', now: '2026-12-01T00:00:00Z' }),
      main: [89631139, 89631139],
      extra: [23995346],
      side: [14558127],
    };
    const json = exportDecksBackup([deck]);
    const parsed = parseDecksBackup(json);
    expect(isOk(parsed) && parsed.value).toEqual([deck]);

    expect(isErr(parseDecksBackup('not-json'))).toBe(true);
    expect(isErr(parseDecksBackup(JSON.stringify({ version: 2, decks: [] })))).toBe(true);
    expect(isErr(parseDecksBackup(JSON.stringify({ version: 1, decks: [{ id: 123 }] })))).toBe(
      true,
    );
  });
});
