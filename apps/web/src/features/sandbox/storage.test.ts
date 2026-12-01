import 'fake-indexeddb/auto';
import { createSandboxState, isErr, isOk, type SandboxSnapshot } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import { createYgoGaiaDb } from '../../lib/db.js';

import {
  deleteSandboxRecord,
  exportSandboxRecordJson,
  importSandboxRecordForDeck,
  listSandboxRecords,
  saveSandboxRecord,
} from './storage.js';

describe('sandbox storage', () => {
  it('saves, lists, exports, imports, and deletes sandbox records', async () => {
    const database = createYgoGaiaDb(`sandbox-storage-${String(Date.now())}`);
    const snap: SandboxSnapshot = {
      id: 'snap-a',
      deckId: 'deck-1',
      kind: 'snapshot',
      name: 'Board A',
      state: createSandboxState({ id: 'deck-1', main: [1, 2, 3], extra: [] }, { seed: 42 }),
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };

    await saveSandboxRecord(snap, database);
    const list = await listSandboxRecords('deck-1', database);
    expect(list).toHaveLength(1);
    expect(list[0]?.name).toBe('Board A');

    const json = exportSandboxRecordJson(snap);
    const imported = importSandboxRecordForDeck(json, 'deck-2');
    expect(isOk(imported)).toBe(true);
    if (isOk(imported)) {
      expect(imported.value.deckId).toBe('deck-2');
      expect(imported.value.id).not.toBe('snap-a');
    }

    const bad = importSandboxRecordForDeck('{not valid', 'deck-2');
    expect(isErr(bad)).toBe(true);

    await deleteSandboxRecord('snap-a', database);
    expect(await listSandboxRecords('deck-1', database)).toHaveLength(0);
    database.close();
  });
});
