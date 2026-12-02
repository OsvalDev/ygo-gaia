import { createEmptyDeck, type Card } from '@ygo-gaia/deck-core';
import {
  DuelWorkerHandler,
  type DuelWorkerTransport,
  type EngineWorkerRequest,
  type EngineWorkerResponse,
} from '@ygo-gaia/engine';
import { beforeEach, describe, expect, it } from 'vitest';

import { useDuelStore } from './store.js';

function createMockTransport(): DuelWorkerTransport {
  const listeners = new Set<(res: EngineWorkerResponse) => void>();
  const handler = new DuelWorkerHandler({
    postMessage(res) {
      for (const l of listeners) {
        l(res);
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

describe('useDuelStore', () => {
  beforeEach(() => {
    useDuelStore.getState().resetDuel();
  });

  it('starts a solo duel, updates board state, responds to prompts, and resets', async () => {
    const deck = {
      ...createEmptyDeck({ id: 'd1', name: 'Test', format: 'tcg' }),
      main: [1001, 1001, 1001, 1001, 1001, 1001],
    };
    const cardsById = new Map<number, Card>([
      [
        1001,
        {
          id: 1001,
          alias: null,
          name: 'Test Striker',
          desc: 'Monster',
          typeFlags: ['Monster', 'Normal'],
          frameType: 'normal',
          isToken: false,
          formatLegality: 'tcg-ocg',
          attribute: 'LIGHT',
          race: 'Warrior',
          level: 4,
          rank: null,
          linkRating: null,
          linkMarkers: [],
          pendulumScale: null,
          atk: 1800,
          def: 1000,
          archetypes: [],
          banlist: { tcg: 'unlimited', ocg: 'unlimited' },
          image: { small: null, large: null, cropped: null },
        },
      ],
    ]);

    useDuelStore.getState().startDuel({
      deck,
      cardsById,
      mode: 'goldfish',
      transport: createMockTransport(),
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(useDuelStore.getState().status).toBe('ready');
    expect(useDuelStore.getState().board.players[0].hand).toHaveLength(5);

    useDuelStore.getState().respond({ kind: 'idle', action: 'summon', index: 0 });
    await new Promise((r) => setTimeout(r, 10));
    expect(useDuelStore.getState().board.players[0].mmz[0]?.code).toBe(1001);
    expect(useDuelStore.getState().lastAnnouncement).toContain('Test Striker');

    useDuelStore.getState().resetDuel();
    expect(useDuelStore.getState().status).toBe('idle');
    expect(useDuelStore.getState().board.started).toBe(false);
  });
});
