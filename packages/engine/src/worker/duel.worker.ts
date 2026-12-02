import type { EngineAssetsManifest } from '@ygo-gaia/deck-core';

import { encodePlayerResponse } from '../protocol/encoder.js';
import { parseEngineMessages } from '../protocol/parser.js';
import type { SoloMode } from '../state/types.js';

import { EngineAssetLoader } from './assets.js';
import { computeAutoPassResponse } from './controller.js';
import {
  ScriptedRulesRuntime,
  type DuelRuntime,
  type EngineCardMeta,
  type FieldStatsUpdate,
} from './runtime.js';
import { OcgCoreWasmRuntime, type OcgCoreModuleLike } from './wasm-runtime.js';

export type EngineWorkerRequest =
  | {
      type: 'init';
      seed: number;
      mode: SoloMode;
      main: number[];
      extra: number[];
      cardCatalog: EngineCardMeta[];
      engineManifest?: EngineAssetsManifest;
      baseUrl?: string;
      wasmUrl?: string;
    }
  | {
      type: 'respond';
      value: number | Uint8Array;
    }
  | {
      type: 'dispose';
    };

export type EngineWorkerResponse =
  | {
      type: 'ready';
      backend: 'wasm' | 'scripted';
    }
  | {
      type: 'loading';
      stage: 'assets' | 'wasm' | 'ready';
    }
  | {
      type: 'messages';
      payload: Uint8Array;
    }
  | {
      type: 'field_stats';
      updates: FieldStatsUpdate[];
    }
  | {
      type: 'error';
      message: string;
    };

export interface WorkerEndpoint {
  postMessage(message: EngineWorkerResponse, transfer?: Transferable[]): void;
}

export class DuelWorkerHandler {
  private runtime: DuelRuntime | null = null;
  private mode: SoloMode = 'goldfish';

  constructor(private readonly endpoint: WorkerEndpoint) {}

  private emitFieldStats(): void {
    if (this.runtime?.queryFieldStats === undefined) {
      return;
    }
    const updates = this.runtime.queryFieldStats();
    if (updates.length > 0) {
      this.endpoint.postMessage({ type: 'field_stats', updates });
    }
  }

  private flushWithAutoPass(initialPayload: Uint8Array): void {
    let payload = initialPayload;
    for (let guard = 0; guard < 16; guard += 1) {
      if (payload.byteLength === 0) {
        this.emitFieldStats();
        return;
      }
      this.endpoint.postMessage({ type: 'messages', payload });
      const parsed = parseEngineMessages(payload);
      const lastPromptMsg = [...parsed].reverse().find((m) => m.type === 'prompt');
      if (lastPromptMsg?.type !== 'prompt') {
        this.emitFieldStats();
        return;
      }
      const auto = computeAutoPassResponse(lastPromptMsg.prompt, this.mode);
      if (auto === null || this.runtime === null) {
        this.emitFieldStats();
        return;
      }
      payload = this.runtime.respond(encodePlayerResponse(auto));
    }
    this.emitFieldStats();
  }

  async handleRequest(req: EngineWorkerRequest): Promise<void> {
    try {
      if (req.type === 'init') {
        this.runtime?.dispose();
        this.mode = req.mode;

        this.endpoint.postMessage({ type: 'loading', stage: 'assets' });
        const loader = new EngineAssetLoader({ baseUrl: req.baseUrl ?? '' });
        const scriptIds = new Set<number>();
        const aliasById = new Map(req.cardCatalog.map((c) => [c.id, c.alias ?? null] as const));
        for (const id of [...req.main, ...req.extra]) {
          const alias = aliasById.get(id);
          scriptIds.add(alias !== undefined && alias !== null && alias > 0 ? alias : id);
        }
        const assets = await loader.loadDeckAssets(req.engineManifest, Array.from(scriptIds));

        const hasCoreScripts =
          assets.coreScripts['constant.lua'] !== undefined &&
          assets.coreScripts['utility.lua'] !== undefined;

        let backend: 'wasm' | 'scripted' = 'scripted';
        if (req.wasmUrl !== undefined && hasCoreScripts) {
          try {
            this.endpoint.postMessage({ type: 'loading', stage: 'wasm' });
            const wasmFactory = (await import(/* @vite-ignore */ req.wasmUrl)) as {
              default: (opts: {
                locateFile: (path: string) => string;
              }) => Promise<OcgCoreModuleLike>;
            };
            const wasmBase = req.wasmUrl.replace(/[^/]+$/u, '');
            const mod = await wasmFactory.default({
              locateFile: (file) => `${wasmBase}${file}`,
            });
            loader.mountToEmscriptenFs(mod.FS, assets);
            this.runtime = new OcgCoreWasmRuntime(mod);
            backend = 'wasm';
          } catch (wasmError) {
            console.error('[ygo-gaia/engine] Failed to initialize ocgcore-wasm:', wasmError);
            this.runtime = new ScriptedRulesRuntime();
          }
        } else {
          this.runtime = new ScriptedRulesRuntime();
        }

        this.endpoint.postMessage({ type: 'ready', backend });

        const initialPayload = this.runtime.init({
          seed: req.seed,
          mode: req.mode,
          main: req.main,
          extra: req.extra,
          cardCatalog: req.cardCatalog,
        });
        this.flushWithAutoPass(initialPayload);
        return;
      }

      if (req.type === 'respond') {
        if (this.runtime === null) {
          this.endpoint.postMessage({ type: 'error', message: 'Engine not initialized' });
          return;
        }
        const nextPayload = this.runtime.respond(req.value);
        this.flushWithAutoPass(nextPayload);
        return;
      }

      this.runtime?.dispose();
      this.runtime = null;
    } catch (error) {
      this.endpoint.postMessage({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unknown worker error',
      });
    }
  }
}

declare const self: {
  onmessage: ((event: MessageEvent<EngineWorkerRequest>) => void) | null;
  postMessage(message: EngineWorkerResponse, transfer?: Transferable[]): void;
};

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  const handler = new DuelWorkerHandler(self);
  self.onmessage = (event: MessageEvent<EngineWorkerRequest>) => {
    void handler.handleRequest(event.data);
  };
}
