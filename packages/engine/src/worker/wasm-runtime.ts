import type { DuelInitConfig, DuelRuntime } from './runtime.js';

export interface OcgCoreModuleLike {
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: Uint8Array | string): void;
  };
  HEAPU8: Uint8Array;
  _ygo_create_duel(seed: number): number;
  _ygo_start_duel(pduel: number, options: number): void;
  _ygo_process(pduel: number): number;
  _ygo_set_responsei(pduel: number, value: number): void;
  _ygo_set_responseb(pduel: number, ptr: number, len: number): void;
  _ygo_get_message(pduel: number, outPtrPtr: number): number;
  _ygo_end_duel(pduel: number): void;
  _malloc(size: number): number;
  _free(ptr: number): void;
}

/**
 * Runtime adapter backed by Emscripten-compiled `ocgcore.wasm` exports (`packages/engine/wasm/bridge.cpp`).
 */
export class OcgCoreWasmRuntime implements DuelRuntime {
  private pduel = 0;

  constructor(private readonly mod: OcgCoreModuleLike) {}

  private drainMessages(): Uint8Array {
    if (this.pduel === 0) {
      return new Uint8Array(0);
    }
    const outPtrPtr = this.mod._malloc(4);
    try {
      this.mod._ygo_process(this.pduel);
      const len = this.mod._ygo_get_message(this.pduel, outPtrPtr);
      if (len <= 0) {
        return new Uint8Array(0);
      }
      const view = new DataView(this.mod.HEAPU8.buffer, outPtrPtr, 4);
      const msgPtr = view.getUint32(0, true);
      return this.mod.HEAPU8.slice(msgPtr, msgPtr + len);
    } finally {
      this.mod._free(outPtrPtr);
    }
  }

  init(config: DuelInitConfig): Uint8Array {
    this.pduel = this.mod._ygo_create_duel(config.seed >>> 0);
    this.mod._ygo_start_duel(this.pduel, 0);
    return this.drainMessages();
  }

  respond(value: number | Uint8Array): Uint8Array {
    if (this.pduel === 0) {
      return new Uint8Array(0);
    }
    if (typeof value === 'number') {
      this.mod._ygo_set_responsei(this.pduel, value);
    } else {
      const ptr = this.mod._malloc(value.byteLength);
      try {
        this.mod.HEAPU8.set(value, ptr);
        this.mod._ygo_set_responseb(this.pduel, ptr, value.byteLength);
      } finally {
        this.mod._free(ptr);
      }
    }
    return this.drainMessages();
  }

  dispose(): void {
    if (this.pduel !== 0) {
      this.mod._ygo_end_duel(this.pduel);
      this.pduel = 0;
    }
  }
}
