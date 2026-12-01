import {
  isOk,
  parseSandboxRecordJson,
  serializeSandboxRecord,
  type Result,
  type SandboxImportError,
  type SandboxRecord,
} from '@ygo-gaia/deck-core';

import { db, type YgoGaiaDb } from '../../lib/db.js';

export async function listSandboxRecords(
  deckId: string,
  database: YgoGaiaDb = db,
): Promise<SandboxRecord[]> {
  const rows = await database.sandboxRecords.where('deckId').equals(deckId).toArray();
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveSandboxRecord(
  record: SandboxRecord,
  database: YgoGaiaDb = db,
): Promise<void> {
  await database.sandboxRecords.put(record);
}

export async function deleteSandboxRecord(id: string, database: YgoGaiaDb = db): Promise<void> {
  await database.sandboxRecords.delete(id);
}

export function exportSandboxRecordJson(record: SandboxRecord): string {
  return serializeSandboxRecord(record);
}

export function importSandboxRecordForDeck(
  raw: string,
  targetDeckId: string,
  now = new Date().toISOString(),
): Result<SandboxRecord, SandboxImportError> {
  const parsed = parseSandboxRecordJson(raw);
  if (!isOk(parsed)) {
    return parsed;
  }
  const newId = `${parsed.value.kind}-${String(Date.now())}-${Math.random().toString(36).slice(2, 8)}`;
  const normalized: SandboxRecord =
    parsed.value.kind === 'snapshot'
      ? {
          ...parsed.value,
          id: newId,
          deckId: targetDeckId,
          state: { ...parsed.value.state, deckId: targetDeckId },
          updatedAt: now,
        }
      : {
          ...parsed.value,
          id: newId,
          deckId: targetDeckId,
          initialState: { ...parsed.value.initialState, deckId: targetDeckId },
          updatedAt: now,
        };
  return { ok: true, value: normalized };
}
