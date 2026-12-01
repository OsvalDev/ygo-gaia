import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { createHistory, pushHistory, redoHistory, undoHistory } from '../history.js';
import { isErr, isOk } from '../result.js';

import { applySandboxAction } from './actions.js';
import { collectAllNonTokenInstanceIds, createSandboxState } from './board.js';
import { parseSandboxRecordJson, replayToIndex, serializeSandboxRecord } from './replay.js';
import {
  MAX_SANDBOX_IMPORT_BYTES,
  type SandboxAction,
  type SandboxReplay,
  type SandboxSnapshot,
} from './types.js';

const DECK = {
  id: 'deck-prop',
  main: Array.from({ length: 15 }, (_, i) => 1000 + i),
  extra: [2000, 2001, 2002],
};

describe('sandbox replay & properties', () => {
  it('replays action logs deterministically to any step index', () => {
    const initial = createSandboxState(DECK, { seed: 42, shuffle: true });
    const actions: SandboxAction[] = [
      { type: 'draw', count: 5 },
      { type: 'flipCoin' },
      { type: 'rollDie' },
      { type: 'adjustLp', delta: -1000 },
      { type: 'setPhase', phase: 'MP1' },
    ];

    const end1 = replayToIndex(initial, actions, actions.length);
    const end2 = replayToIndex(initial, actions, actions.length);
    expect(end1).toEqual(end2);

    const mid = replayToIndex(initial, actions, 2);
    expect(mid.hand).toHaveLength(5);
    expect(mid.utilities.lastCoin).toBeDefined();
    expect(mid.utilities.lastDie).toBeUndefined();
    expect(mid.utilities.lp).toBe(8000);
  });

  it('conserves all non-token card instances across arbitrary actions and undo/redo', () => {
    const initial = createSandboxState(DECK, { seed: 123, shuffle: true });
    const expectedIds = new Set(collectAllNonTokenInstanceIds(initial));

    const actionArb: fc.Arbitrary<SandboxAction> = fc.oneof(
      fc.constant({ type: 'shuffleMainDeck' } as const),
      fc.constantFrom<1 | 5 | 6>(1, 5, 6).map((count) => ({ type: 'draw', count }) as const),
      fc.constant({ type: 'millTop' } as const),
      fc
        .tuple(
          fc.integer({ min: 0, max: 14 }).map((i) => `main-${String(i)}`),
          fc
            .integer({ min: 0, max: 4 })
            .map((i) => ({ zone: 'mmz' as const, index: i as 0 | 1 | 2 | 3 | 4 })),
        )
        .map(([instanceId, target]) => ({ type: 'moveCard', instanceId, target }) as const),
      fc.integer({ min: 0, max: 14 }).map(
        (i) =>
          ({
            type: 'moveCard',
            instanceId: `main-${String(i)}`,
            target: { zone: 'gy' },
          }) as const,
      ),
      fc
        .tuple(
          fc.integer({ min: 0, max: 14 }).map((i) => `main-${String(i)}`),
          fc.integer({ min: 0, max: 2 }).map((i) => `extra-${String(i)}`),
        )
        .map(
          ([materialInstanceId, hostInstanceId]) =>
            ({ type: 'attachXyzMaterial', materialInstanceId, hostInstanceId }) as const,
        ),
      fc.integer({ min: 0, max: 4 }).map(
        (i) =>
          ({
            type: 'spawnToken',
            target: { zone: 'mmz', index: i as 0 | 1 | 2 | 3 | 4 },
            spec: { name: 'T', atk: 0, def: 0, level: 1 },
          }) as const,
      ),
    );

    fc.assert(
      fc.property(fc.array(actionArb, { minLength: 1, maxLength: 30 }), (actions) => {
        let history = createHistory(initial);
        for (const action of actions) {
          const next = applySandboxAction(history.present, action);
          history = pushHistory(history, next);
          const ids = collectAllNonTokenInstanceIds(history.present);
          expect(ids).toHaveLength(expectedIds.size);
          expect(new Set(ids)).toEqual(expectedIds);
        }

        // Undo and redo preserve conservation
        const undone = undoHistory(history);
        expect(new Set(collectAllNonTokenInstanceIds(undone.present))).toEqual(expectedIds);
        const redone = redoHistory(undone);
        expect(new Set(collectAllNonTokenInstanceIds(redone.present))).toEqual(expectedIds);
      }),
      { numRuns: 50 },
    );
  });

  it('round-trips valid snapshots and replays and rejects malformed or oversized JSON', () => {
    const initial = createSandboxState(DECK, { seed: 7, shuffle: false });
    const snapshot: SandboxSnapshot = {
      id: 'snap-1',
      deckId: DECK.id,
      kind: 'snapshot',
      name: 'Turn 1 Board',
      state: initial,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };

    const parsedSnap = parseSandboxRecordJson(serializeSandboxRecord(snapshot));
    expect(isOk(parsedSnap)).toBe(true);

    const replay: SandboxReplay = {
      id: 'rep-1',
      deckId: DECK.id,
      kind: 'replay',
      name: 'Combo Replay',
      initialState: initial,
      actions: [
        { type: 'shuffleMainDeck' },
        { type: 'draw', count: 5 },
        { type: 'millTop' },
        { type: 'moveCard', instanceId: 'main-0', target: { zone: 'mmz', index: 0 } },
        { type: 'moveCard', instanceId: 'main-1', target: { zone: 'stz', index: 0 } },
        { type: 'moveCard', instanceId: 'extra-0', target: { zone: 'emz', index: 0 } },
        { type: 'moveCard', instanceId: 'main-2', target: { zone: 'field' } },
        { type: 'setPosition', instanceId: 'main-0', position: 'defense' },
        { type: 'toggleOrientation', instanceId: 'main-0' },
        { type: 'adjustCounter', instanceId: 'main-0', counterName: 'C', delta: 1 },
        { type: 'setNote', instanceId: 'main-0', note: 'hi' },
        { type: 'attachXyzMaterial', materialInstanceId: 'main-3', hostInstanceId: 'extra-0' },
        {
          type: 'detachXyzMaterial',
          hostInstanceId: 'extra-0',
          materialInstanceId: 'main-3',
          target: { zone: 'gy' },
        },
        {
          type: 'spawnToken',
          target: { zone: 'mmz', index: 1 },
          spec: { name: 'Tok', atk: 0, def: 0, level: 1 },
        },
        { type: 'removeToken', instanceId: 'token-1' },
        { type: 'adjustLp', delta: -500 },
        { type: 'setLp', lp: 7000 },
        { type: 'halveLp' },
        { type: 'flipCoin' },
        { type: 'rollDie' },
        { type: 'setPhase', phase: 'MP1' },
        { type: 'nextTurn' },
        { type: 'reset', seed: 12 },
      ],
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const parsedReplay = parseSandboxRecordJson(serializeSandboxRecord(replay));
    expect(isOk(parsedReplay)).toBe(true);

    const oversized = 'x'.repeat(MAX_SANDBOX_IMPORT_BYTES + 10);
    const oversizedRes = parseSandboxRecordJson(oversized);
    expect(isErr(oversizedRes)).toBe(true);
    if (isErr(oversizedRes)) {
      expect(oversizedRes.error.code).toBe('input-too-large');
    }

    const malformed = parseSandboxRecordJson('{bad json');
    expect(isErr(malformed)).toBe(true);
    if (isErr(malformed)) {
      expect(malformed.error.code).toBe('invalid-syntax');
    }

    expect(isErr(parseSandboxRecordJson('[]'))).toBe(true);
    expect(isErr(parseSandboxRecordJson(JSON.stringify({ kind: 'unknown' })))).toBe(true);
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'snapshot',
            state: { bad: true },
          }),
        ),
      ),
    ).toBe(true);
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'replay',
            initialState: initial,
            actions: [{ type: 'unknownAction' }],
          }),
        ),
      ),
    ).toBe(true);
    const badMetaRes = parseSandboxRecordJson(
      JSON.stringify({
        id: '1',
        deckId: 'd',
        name: 'n',
        createdAt: 't',
        updatedAt: 't',
        kind: 'other',
      }),
    );
    expect(isErr(badMetaRes)).toBe(true);
    if (isErr(badMetaRes)) {
      expect(badMetaRes.error.code).toBe('invalid-schema');
    }

    // Invalid zone refs and counters inside replay actions/state
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'replay',
            initialState: initial,
            actions: [
              { type: 'moveCard', instanceId: 'main-0', target: { zone: 'mmz', index: 9 } },
            ],
          }),
        ),
      ),
    ).toBe(true);
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'replay',
            initialState: initial,
            actions: [
              { type: 'moveCard', instanceId: 'main-0', target: { zone: 'emz', index: 4 } },
            ],
          }),
        ),
      ),
    ).toBe(true);
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'replay',
            initialState: initial,
            actions: [{ type: 'moveCard', instanceId: 'main-0', target: { zone: 'nope' } }],
          }),
        ),
      ),
    ).toBe(true);

    const badCounterState = {
      ...initial,
      hand: [
        {
          instanceId: 'main-0',
          cardId: 1,
          position: 'attack',
          orientation: 'face-up',
          counters: { bad: 'not-a-number' },
          note: '',
          xyzMaterials: [],
          isToken: false,
        },
      ],
    };
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'snapshot',
            state: badCounterState,
          }),
        ),
      ),
    ).toBe(true);
    expect(
      isErr(
        parseSandboxRecordJson(
          JSON.stringify({
            id: '1',
            deckId: 'd',
            name: 'n',
            createdAt: 't',
            updatedAt: 't',
            kind: 'snapshot',
            state: {
              ...initial,
              utilities: { lp: 8000, turn: 1, phase: 'BAD_PHASE' },
            },
          }),
        ),
      ),
    ).toBe(true);
  });
});
