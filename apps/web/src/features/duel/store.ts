import type { Card, Deck, EngineAssetsManifest } from '@ygo-gaia/deck-core';
import {
  applyEngineMessage,
  createInitialDuelState,
  DuelEngineClient,
  type DuelBoardState,
  type DuelWorkerTransport,
  type PlayerResponseChoice,
  type SoloMode,
} from '@ygo-gaia/engine';
import { create } from 'zustand';

function toEngineStat(stat: Card['atk'] | undefined): number | null {
  if (stat === 'unknown') {
    return -2;
  }
  return typeof stat === 'number' ? stat : null;
}

export interface DuelStoreState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  loadingStage: 'assets' | 'wasm' | 'ready' | null;
  backend: 'wasm' | 'scripted' | null;
  errorMessage: string | null;
  mode: SoloMode;
  board: DuelBoardState;
  lastAnnouncement: string;
  client: DuelEngineClient | null;
  setMode: (mode: SoloMode) => void;
  startDuel: (options: {
    deck: Deck;
    cardsById: ReadonlyMap<number, Card>;
    setcodesById?: ReadonlyMap<number, ReadonlyArray<number>>;
    mode?: SoloMode;
    seed?: number;
    engineManifest?: EngineAssetsManifest;
    baseUrl?: string;
    wasmUrl?: string;
    transport?: DuelWorkerTransport;
  }) => void;
  respond: (choice: PlayerResponseChoice) => void;
  resetDuel: () => void;
}

export const useDuelStore = create<DuelStoreState>((set, get) => ({
  status: 'idle',
  loadingStage: null,
  backend: null,
  errorMessage: null,
  mode: 'goldfish',
  board: createInitialDuelState(),
  lastAnnouncement: '',
  client: null,

  setMode(mode) {
    set({ mode });
  },

  startDuel({
    deck,
    cardsById,
    setcodesById,
    mode,
    seed = 42,
    engineManifest,
    baseUrl,
    wasmUrl = '/wasm/ocgcore.mjs',
    transport,
  }) {
    get().client?.dispose();

    const activeMode = mode ?? get().mode;
    const lookupName = (code: number) => cardsById.get(code)?.name ?? `Card #${String(code)}`;

    set({
      status: 'loading',
      loadingStage: 'assets',
      errorMessage: null,
      mode: activeMode,
      board: createInitialDuelState(),
      lastAnnouncement: 'Starting solo duel.',
    });

    const client = new DuelEngineClient(
      {
        onLoading(stage) {
          set({ loadingStage: stage });
        },
        onReady(backend) {
          set({ status: 'ready', backend, loadingStage: 'ready' });
        },
        onMessages(messages) {
          set((prev) => {
            let nextBoard = prev.board;
            let latestAnnouncement = prev.lastAnnouncement;
            for (const msg of messages) {
              const res = applyEngineMessage(nextBoard, msg, lookupName);
              nextBoard = res.state;
              if (res.announcement !== null) {
                latestAnnouncement = res.announcement;
              }
            }
            return {
              board: nextBoard,
              lastAnnouncement: latestAnnouncement,
            };
          });
        },
        onError(message) {
          set({
            status: 'error',
            errorMessage: message,
            lastAnnouncement: `Engine error: ${message}`,
          });
        },
      },
      transport,
    );

    const tokenIds: number[] = [];
    for (const [id, card] of cardsById.entries()) {
      if (card.isToken) {
        tokenIds.push(id);
      }
    }
    const uniqueIds = Array.from(new Set([...deck.main, ...deck.extra, ...tokenIds]));
    const cardCatalog = uniqueIds.map((id) => {
      const card = cardsById.get(id);
      const setcodes = card?.setcodes ?? setcodesById?.get(id);
      return {
        id,
        alias: card?.alias ?? null,
        ...(setcodes !== undefined && setcodes.length > 0 ? { setcodes } : {}),
        name: card?.name ?? `Card #${String(id)}`,
        frameType: card?.frameType ?? 'normal',
        typeFlags: card?.typeFlags ?? [],
        attribute: card?.attribute ?? null,
        race: card?.race ?? null,
        atk: toEngineStat(card?.atk ?? card?.monsterStats?.atk),
        def: toEngineStat(card?.def ?? card?.monsterStats?.def),
        level: card?.level ?? card?.monsterStats?.level ?? null,
        rank: card?.rank ?? null,
        linkRating: card?.linkRating ?? null,
        linkMarkers: card?.linkMarkers ?? [],
        pendulumScale: card?.pendulumScale ?? null,
      };
    });

    set({ client });
    client.init({
      seed,
      mode: activeMode,
      main: [...deck.main],
      extra: [...deck.extra],
      cardCatalog,
      ...(baseUrl !== undefined ? { baseUrl } : {}),
      wasmUrl,
      ...(engineManifest !== undefined ? { engineManifest } : {}),
    });
  },

  respond(choice) {
    get().client?.respond(choice);
  },

  resetDuel() {
    get().client?.dispose();
    set({
      status: 'idle',
      loadingStage: null,
      backend: null,
      errorMessage: null,
      board: createInitialDuelState(),
      lastAnnouncement: 'Duel reset.',
      client: null,
    });
  },
}));
