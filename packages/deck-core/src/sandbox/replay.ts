import { utf8ByteLength } from '../codecs/common.js';
import { err, ok, type Result } from '../result.js';

import { applySandboxAction } from './actions.js';
import { DUEL_PHASES } from './board.js';
import {
  MAX_SANDBOX_IMPORT_BYTES,
  type BoardCardInstance,
  type DuelPhase,
  type SandboxAction,
  type SandboxImportError,
  type SandboxRecord,
  type SandboxState,
  type ZoneRef,
} from './types.js';

/** Replays `actions[0 .. targetIndex - 1]` from `initialState` deterministically. */
export function replayToIndex(
  initialState: SandboxState,
  actions: ReadonlyArray<SandboxAction>,
  targetIndex: number,
): SandboxState {
  const clamped = Math.max(0, Math.min(targetIndex, actions.length));
  let current = initialState;
  for (let i = 0; i < clamped; i += 1) {
    const action = actions[i];
    if (action !== undefined) {
      current = applySandboxAction(current, action);
    }
  }
  return current;
}

export function serializeSandboxRecord(record: SandboxRecord): string {
  return JSON.stringify(record, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isDuelPhase(value: unknown): value is DuelPhase {
  return isString(value) && (DUEL_PHASES as ReadonlyArray<string>).includes(value);
}

function isZoneRef(value: unknown): value is ZoneRef {
  if (!isRecord(value) || !isString(value['zone'])) {
    return false;
  }
  const zone = value['zone'];
  if (
    zone === 'field' ||
    zone === 'gy' ||
    zone === 'banished' ||
    zone === 'mainDeck' ||
    zone === 'extraDeck' ||
    zone === 'hand'
  ) {
    return true;
  }
  if (zone === 'mmz' || zone === 'stz') {
    const idx = value['index'];
    return Number.isInteger(idx) && typeof idx === 'number' && idx >= 0 && idx <= 4;
  }
  if (zone === 'emz') {
    const idx = value['index'];
    return Number.isInteger(idx) && typeof idx === 'number' && idx >= 0 && idx <= 1;
  }
  return false;
}

function isBoardCardInstance(value: unknown, depth = 0): value is BoardCardInstance {
  if (depth > 4 || !isRecord(value)) {
    return false;
  }
  if (
    !isString(value['instanceId']) ||
    !isFiniteNumber(value['cardId']) ||
    (value['position'] !== 'attack' && value['position'] !== 'defense') ||
    (value['orientation'] !== 'face-up' && value['orientation'] !== 'face-down') ||
    !isRecord(value['counters']) ||
    !isString(value['note']) ||
    !Array.isArray(value['xyzMaterials']) ||
    typeof value['isToken'] !== 'boolean'
  ) {
    return false;
  }
  for (const v of Object.values(value['counters'])) {
    if (!isFiniteNumber(v)) {
      return false;
    }
  }
  for (const mat of value['xyzMaterials']) {
    if (!isBoardCardInstance(mat, depth + 1)) {
      return false;
    }
  }
  return true;
}

function isSlotArray(value: unknown, expectedLength: number): boolean {
  if (!Array.isArray(value) || value.length !== expectedLength) {
    return false;
  }
  return value.every((item) => item === null || isBoardCardInstance(item));
}

function isCardArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => isBoardCardInstance(item));
}

export function isValidSandboxState(value: unknown): value is SandboxState {
  if (!isRecord(value)) {
    return false;
  }
  if (
    !isString(value['deckId']) ||
    !isFiniteNumber(value['seed']) ||
    !isFiniteNumber(value['rngStep']) ||
    !isFiniteNumber(value['tokenCounter']) ||
    !Array.isArray(value['initialMainDeckIds']) ||
    !Array.isArray(value['initialExtraDeckIds']) ||
    !isSlotArray(value['mmz'], 5) ||
    !isSlotArray(value['stz'], 5) ||
    !isSlotArray(value['emz'], 2) ||
    (value['field'] !== null && !isBoardCardInstance(value['field'])) ||
    !isCardArray(value['gy']) ||
    !isCardArray(value['banished']) ||
    !isCardArray(value['mainDeck']) ||
    !isCardArray(value['extraDeck']) ||
    !isCardArray(value['hand']) ||
    !isRecord(value['utilities'])
  ) {
    return false;
  }
  const utils = value['utilities'];
  if (
    !isFiniteNumber(utils['lp']) ||
    !isFiniteNumber(utils['turn']) ||
    !isDuelPhase(utils['phase'])
  ) {
    return false;
  }
  return true;
}

function isValidSandboxAction(value: unknown): value is SandboxAction {
  if (!isRecord(value) || !isString(value['type'])) {
    return false;
  }
  switch (value['type']) {
    case 'shuffleMainDeck':
    case 'millTop':
    case 'halveLp':
    case 'flipCoin':
    case 'rollDie':
    case 'nextTurn':
      return true;
    case 'reset':
      return value['seed'] === undefined || isFiniteNumber(value['seed']);
    case 'draw':
      return value['count'] === 1 || value['count'] === 5 || value['count'] === 6;
    case 'moveCard':
      return isString(value['instanceId']) && isZoneRef(value['target']);
    case 'setPosition':
      return (
        isString(value['instanceId']) &&
        (value['position'] === 'attack' || value['position'] === 'defense')
      );
    case 'toggleOrientation':
    case 'removeToken':
      return isString(value['instanceId']);
    case 'adjustCounter':
      return (
        isString(value['instanceId']) &&
        isString(value['counterName']) &&
        isFiniteNumber(value['delta'])
      );
    case 'setNote':
      return isString(value['instanceId']) && isString(value['note']);
    case 'attachXyzMaterial':
      return isString(value['materialInstanceId']) && isString(value['hostInstanceId']);
    case 'detachXyzMaterial':
      return (
        isString(value['hostInstanceId']) &&
        isString(value['materialInstanceId']) &&
        isZoneRef(value['target'])
      );
    case 'spawnToken':
      return (
        isZoneRef(value['target']) &&
        isRecord(value['spec']) &&
        isString(value['spec']['name']) &&
        isFiniteNumber(value['spec']['atk']) &&
        isFiniteNumber(value['spec']['def']) &&
        isFiniteNumber(value['spec']['level'])
      );
    case 'adjustLp':
      return isFiniteNumber(value['delta']);
    case 'setLp':
      return isFiniteNumber(value['lp']);
    case 'setPhase':
      return isDuelPhase(value['phase']);
    default:
      return false;
  }
}

/** Validates and parses an untrusted JSON string into a `SandboxSnapshot` or `SandboxReplay`. */
export function parseSandboxRecordJson(raw: string): Result<SandboxRecord, SandboxImportError> {
  if (utf8ByteLength(raw) > MAX_SANDBOX_IMPORT_BYTES) {
    return err({
      code: 'input-too-large',
      message: `Sandbox import exceeds maximum size of ${String(MAX_SANDBOX_IMPORT_BYTES)} bytes.`,
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return err({
      code: 'invalid-syntax',
      message: 'Sandbox import is not valid JSON.',
    });
  }

  if (!isRecord(parsed)) {
    return err({
      code: 'invalid-schema',
      message: 'Sandbox import must be a JSON object.',
    });
  }

  if (
    !isString(parsed['id']) ||
    !isString(parsed['deckId']) ||
    !isString(parsed['name']) ||
    !isString(parsed['createdAt']) ||
    !isString(parsed['updatedAt'])
  ) {
    return err({
      code: 'invalid-schema',
      message: 'Sandbox import is missing required metadata fields.',
    });
  }

  if (parsed['kind'] === 'snapshot') {
    if (!isValidSandboxState(parsed['state'])) {
      return err({
        code: 'invalid-schema',
        message: 'Snapshot state is invalid.',
      });
    }
    return ok(parsed as unknown as SandboxRecord);
  }

  if (parsed['kind'] === 'replay') {
    if (
      !isValidSandboxState(parsed['initialState']) ||
      !Array.isArray(parsed['actions']) ||
      !parsed['actions'].every((a) => isValidSandboxAction(a))
    ) {
      return err({
        code: 'invalid-schema',
        message: 'Replay initialState or actions are invalid.',
      });
    }
    return ok(parsed as unknown as SandboxRecord);
  }

  return err({
    code: 'invalid-schema',
    message: 'Sandbox import kind must be "snapshot" or "replay".',
  });
}
