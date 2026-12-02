import type { EngineAssetsManifest } from '@ygo-gaia/deck-core';

import { encodePlayerResponse } from './protocol/encoder.js';
import { parseEngineMessages } from './protocol/parser.js';
import type { EngineMessage, PlayerResponseChoice } from './protocol/types.js';
import type { SoloMode } from './state/types.js';
import type { EngineWorkerRequest, EngineWorkerResponse } from './worker/duel.worker.js';
import type { EngineCardMeta } from './worker/runtime.js';

export interface DuelWorkerTransport {
  postMessage(req: EngineWorkerRequest): void;
  onMessage(listener: (res: EngineWorkerResponse) => void): () => void;
  terminate(): void;
}

export interface DuelClientHandlers {
  onLoading?: (stage: 'assets' | 'wasm' | 'ready') => void;
  onReady?: (backend: 'wasm' | 'scripted') => void;
  onMessages?: (messages: EngineMessage[]) => void;
  onError?: (message: string) => void;
}

function createBrowserWorkerTransport(): DuelWorkerTransport {
  const worker = new Worker(new URL('./worker/duel.worker.ts', import.meta.url), {
    type: 'module',
  });
  return {
    postMessage(req) {
      worker.postMessage(req);
    },
    onMessage(listener) {
      const handler = (event: MessageEvent<EngineWorkerResponse>) => {
        listener(event.data);
      };
      worker.addEventListener('message', handler);
      return () => {
        worker.removeEventListener('message', handler);
      };
    },
    terminate() {
      worker.terminate();
    },
  };
}

export class DuelEngineClient {
  private readonly transport: DuelWorkerTransport;
  private readonly unlisten: () => void;

  constructor(handlers: DuelClientHandlers, transport?: DuelWorkerTransport) {
    this.transport = transport ?? createBrowserWorkerTransport();
    this.unlisten = this.transport.onMessage((res) => {
      if (res.type === 'loading') {
        handlers.onLoading?.(res.stage);
      } else if (res.type === 'ready') {
        handlers.onReady?.(res.backend);
      } else if (res.type === 'messages') {
        handlers.onMessages?.(parseEngineMessages(res.payload));
      } else if (res.type === 'field_stats') {
        handlers.onMessages?.(
          res.updates.map((u) => ({
            type: 'field_stats',
            player: u.player,
            location: u.location,
            cards: u.cards,
          })),
        );
      } else {
        handlers.onError?.(res.message);
      }
    });
  }

  init(options: {
    seed: number;
    mode: SoloMode;
    main: number[];
    extra: number[];
    cardCatalog: EngineCardMeta[];
    engineManifest?: EngineAssetsManifest;
    baseUrl?: string;
    wasmUrl?: string;
  }): void {
    this.transport.postMessage({
      type: 'init',
      ...options,
    });
  }

  respond(choice: PlayerResponseChoice): void {
    this.transport.postMessage({
      type: 'respond',
      value: encodePlayerResponse(choice),
    });
  }

  dispose(): void {
    this.transport.postMessage({ type: 'dispose' });
    this.unlisten();
    this.transport.terminate();
  }
}
