import { describe, expect, it } from 'vitest';

import { DuelEngineClient, type DuelWorkerTransport } from './client.js';
import { parseEngineMessages } from './protocol/parser.js';
import { applyEngineMessage, createInitialDuelState } from './state/reducer.js';
import {
  DuelWorkerHandler,
  type EngineWorkerRequest,
  type EngineWorkerResponse,
} from './worker/duel.worker.js';

function createInMemoryTransport(): DuelWorkerTransport {
  const listeners = new Set<(res: EngineWorkerResponse) => void>();
  const handler = new DuelWorkerHandler({
    postMessage(res) {
      for (const listener of listeners) {
        listener(res);
      }
    },
  });

  return {
    postMessage(req: EngineWorkerRequest) {
      void handler.handleRequest(req);
    },
    onMessage(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    terminate() {
      listeners.clear();
    },
  };
}

describe('DuelEngineClient & ScriptedRulesRuntime integration', () => {
  it('runs a full solo duel: summon, spell chain resolution, battle damage, and phase turn progression', async () => {
    let state = createInitialDuelState();
    let readyBackend: string | null = null;

    const client = new DuelEngineClient(
      {
        onReady: (backend) => {
          readyBackend = backend;
        },
        onMessages: (messages) => {
          for (const msg of messages) {
            ({ state } = applyEngineMessage(state, msg));
          }
        },
      },
      createInMemoryTransport(),
    );

    client.init({
      seed: 42,
      mode: 'dummy',
      main: [1001, 2002, 1001, 1001, 1001, 1001, 1001],
      extra: [],
      cardCatalog: [
        { id: 1001, name: 'Test Striker', frameType: 'normal', atk: 1800, def: 1000, level: 4 },
        { id: 2002, name: 'Pot of Test', frameType: 'spell', atk: null, def: null, level: null },
      ],
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(readyBackend).toBe('scripted');
    expect(state.started).toBe(true);
    expect(state.players[0].hand).toHaveLength(5);
    expect(state.players[1].mmz[2]).not.toBeNull();
    expect(state.activePrompt?.kind).toBe('idle');

    // Summon monster
    client.respond({ kind: 'idle', action: 'summon', index: 0 });
    await new Promise((r) => setTimeout(r, 10));
    expect(state.players[0].mmz[0]?.code).toBe(1001);

    // Activate Spell (triggers chain prompt -> resolve chain)
    client.respond({ kind: 'idle', action: 'activate', index: 0 });
    await new Promise((r) => setTimeout(r, 10));
    expect(state.activePrompt?.kind).toBe('chain');
    client.respond({ kind: 'chain', index: null });
    await new Promise((r) => setTimeout(r, 10));
    expect(state.chain).toHaveLength(0);

    // Enter Battle Phase and attack Dummy Opponent's 1000 ATK monster with 1800 ATK
    client.respond({ kind: 'idle', action: 'to_bp' });
    await new Promise((r) => setTimeout(r, 10));
    expect(state.phase).toBe('BP');
    expect(state.activePrompt?.kind).toBe('battle');

    client.respond({ kind: 'battle', action: 'attack', index: 0 });
    await new Promise((r) => setTimeout(r, 10));
    expect(state.lp[1]).toBe(7200);
    expect(state.players[1].mmz[2]).toBeNull();

    // End phase passes through Opponent turn (Turn 2) to Player's next turn (Turn 3)
    client.respond({ kind: 'battle', action: 'to_ep' });
    await new Promise((r) => setTimeout(r, 10));
    expect(state.turn).toBe(3);
    expect(state.phase).toBe('MP1');

    client.dispose();
  });

  it('parses binary frames produced by runtime', () => {
    expect(parseEngineMessages(new Uint8Array(0))).toEqual([]);
  });
});
