import {
  err,
  ok,
  type Deck,
  type DeckBackupPayload,
  type ProbabilityGroup,
  type Result,
} from '@ygo-gaia/deck-core';

import { db, type YgoGaiaDb } from '../../lib/db.js';

function isQuotaOrRestrictedStorageError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === 'QuotaExceededError' ||
    error.name === 'SecurityError' ||
    error.name === 'InvalidStateError' ||
    error.name === 'DatabaseClosedError'
  );
}

function toStorageMessage(error: unknown): string {
  if (isQuotaOrRestrictedStorageError(error)) {
    return 'Browser storage is unavailable or full. Changes stay in memory—export a JSON backup to avoid losing decks.';
  }
  return error instanceof Error ? error.message : 'Unable to access local deck storage.';
}

export async function loadAllDecks(database: YgoGaiaDb = db): Promise<Result<Deck[], string>> {
  try {
    const decks = await database.decks.orderBy('updatedAt').reverse().toArray();
    return ok(decks);
  } catch (error) {
    return err(toStorageMessage(error));
  }
}

export async function saveDeckRecord(
  deck: Deck,
  database: YgoGaiaDb = db,
): Promise<Result<void, string>> {
  try {
    await database.decks.put(deck);
    return ok(undefined);
  } catch (error) {
    return err(toStorageMessage(error));
  }
}

export async function deleteDeckRecord(
  deckId: string,
  database: YgoGaiaDb = db,
): Promise<Result<void, string>> {
  try {
    await database.decks.delete(deckId);
    return ok(undefined);
  } catch (error) {
    return err(toStorageMessage(error));
  }
}

export async function saveAllDecks(
  decks: ReadonlyArray<Deck>,
  database: YgoGaiaDb = db,
): Promise<Result<void, string>> {
  try {
    await database.decks.bulkPut([...decks]);
    return ok(undefined);
  } catch (error) {
    return err(toStorageMessage(error));
  }
}

export function exportDecksBackup(decks: ReadonlyArray<Deck>): string {
  const payload: DeckBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    decks: [...decks],
  };
  return JSON.stringify(payload, null, 2);
}

function isPasscodeArray(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === 'number' && Number.isInteger(item) && item > 0)
  );
}

function isValidProbabilityGroup(value: unknown): value is ProbabilityGroup {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const g = value as Record<string, unknown>;
  return (
    typeof g['id'] === 'string' &&
    g['id'].length > 0 &&
    typeof g['name'] === 'string' &&
    typeof g['minCount'] === 'number' &&
    Number.isInteger(g['minCount']) &&
    g['minCount'] >= 0 &&
    isPasscodeArray(g['cardIds'])
  );
}

function isValidProbabilityGroups(value: unknown): value is ProbabilityGroup[] | undefined {
  if (value === undefined) {
    return true;
  }
  return Array.isArray(value) && value.every(isValidProbabilityGroup);
}

function isValidDeckRecord(value: unknown): value is Deck {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const d = value as Record<string, unknown>;
  return (
    typeof d['id'] === 'string' &&
    d['id'].length > 0 &&
    typeof d['name'] === 'string' &&
    d['name'].length > 0 &&
    (d['format'] === 'tcg' || d['format'] === 'ocg') &&
    typeof d['createdAt'] === 'string' &&
    typeof d['updatedAt'] === 'string' &&
    isPasscodeArray(d['main']) &&
    isPasscodeArray(d['extra']) &&
    isPasscodeArray(d['side']) &&
    isValidProbabilityGroups(d['probabilityGroups'])
  );
}

export function parseDecksBackup(raw: string): Result<Deck[], string> {
  if (raw.length > 2 * 1024 * 1024) {
    return err('Backup file exceeds 2 MB limit.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return err('Backup file is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return err('Backup file has an invalid structure.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj['version'] !== 1 || !Array.isArray(obj['decks'])) {
    return err('Unsupported backup version or missing decks array.');
  }

  const decks: Deck[] = [];
  for (const item of obj['decks']) {
    if (!isValidDeckRecord(item)) {
      return err('Backup contains a malformed deck entry.');
    }
    decks.push({
      id: item.id,
      name: item.name,
      format: item.format,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      main: [...item.main],
      extra: [...item.extra],
      side: [...item.side],
      ...(item.probabilityGroups !== undefined
        ? {
            probabilityGroups: item.probabilityGroups.map((g) => ({
              id: g.id,
              name: g.name,
              minCount: g.minCount,
              cardIds: [...g.cardIds],
            })),
          }
        : {}),
    });
  }

  return ok(decks);
}
