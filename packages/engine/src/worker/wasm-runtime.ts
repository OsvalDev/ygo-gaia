import { LOCATION, POS, QUERY } from '../protocol/constants.js';
import { parseLocationQuery } from '../protocol/query.js';

import { encodeOcgCardData } from './card-data.js';
import type { DuelInitConfig, DuelRuntime, FieldStatsUpdate } from './runtime.js';

export const OCG_DUEL_STATUS_CONTINUE = 2;
/** Master Rule 5 / April 2020 duel flags for edo9300/ygopro-core. */
export const OCG_MR5_FLAGS = 0x400 | 0x800 | 0x1000 | 0x2000 | 0x4000 | 0x8000 | 0x10000 | 0x40000;

export interface OcgCoreModuleLike {
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: Uint8Array | string): void;
  };
  HEAPU8: Uint8Array;
  _ygo_register_card(
    code: number,
    alias: number,
    setcodeLo: number,
    setcodeHi: number,
    type: number,
    level: number,
    attribute: number,
    raceLo: number,
    raceHi: number,
    attack: number,
    defense: number,
    lscale: number,
    rscale: number,
    linkMarker: number,
  ): void;
  _ygo_create_duel(seed: number, flags: number): number;
  _ygo_new_card(
    pduel: number,
    team: number,
    duelist: number,
    code: number,
    con: number,
    loc: number,
    seq: number,
    pos: number,
  ): void;
  _ygo_start_duel(pduel: number, options: number): void;
  _ygo_process(pduel: number): number;
  _ygo_set_responsei(pduel: number, value: number): void;
  _ygo_set_responseb(pduel: number, ptr: number, len: number): void;
  _ygo_query_field_card(
    pduel: number,
    playerid: number,
    location: number,
    queryFlag: number,
    bufPtr: number,
    useCache: number,
  ): number;
  _ygo_get_message(pduel: number, outPtrPtr: number): number;
  _ygo_end_duel(pduel: number): void;
  _malloc(size: number): number;
  _free(ptr: number): void;
}

function concatChunks(chunks: ReadonlyArray<Uint8Array>): Uint8Array {
  if (chunks.length === 0) return new Uint8Array(0);
  if (chunks.length === 1 && chunks[0] !== undefined) return chunks[0];
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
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
    const chunks: Uint8Array[] = [];
    const outPtrPtr = this.mod._malloc(4);
    try {
      for (let guard = 0; guard < 64; guard += 1) {
        const status = this.mod._ygo_process(this.pduel);
        const len = this.mod._ygo_get_message(this.pduel, outPtrPtr);
        if (len > 0) {
          const view = new DataView(this.mod.HEAPU8.buffer, outPtrPtr, 4);
          const msgPtr = view.getUint32(0, true);
          chunks.push(this.mod.HEAPU8.slice(msgPtr, msgPtr + len));
        }
        if (status !== OCG_DUEL_STATUS_CONTINUE) {
          break;
        }
      }
      return concatChunks(chunks);
    } finally {
      this.mod._free(outPtrPtr);
    }
  }

  init(config: DuelInitConfig): Uint8Array {
    for (const meta of config.cardCatalog) {
      const encoded = encodeOcgCardData(meta);
      this.mod._ygo_register_card(
        encoded.code,
        encoded.alias,
        encoded.setcodeLo,
        encoded.setcodeHi,
        encoded.type,
        encoded.level,
        encoded.attribute,
        encoded.race >>> 0,
        Math.floor(encoded.race / 0x1_0000_0000) >>> 0,
        encoded.attack,
        encoded.defense,
        encoded.lscale,
        encoded.rscale,
        encoded.linkMarker,
      );
    }

    this.pduel = this.mod._ygo_create_duel(config.seed >>> 0, OCG_MR5_FLAGS);
    if (this.pduel === 0) {
      throw new Error('Failed to create ocgcore duel');
    }

    // Load Player 0 Main & Extra Deck
    config.main.forEach((code, idx) => {
      this.mod._ygo_new_card(this.pduel, 0, 0, code, 0, LOCATION.DECK, idx, POS.FACEDOWN_DEFENSE);
    });
    config.extra.forEach((code, idx) => {
      this.mod._ygo_new_card(this.pduel, 0, 0, code, 0, LOCATION.EXTRA, idx, POS.FACEDOWN_DEFENSE);
    });

    // Load Player 1 Deck (40 passive cards so ocgcore does not deck-out Player 1 on startup)
    const fallbackOppCode = config.main[0] ?? 89631139;
    const oppDeck = Array.from({ length: 40 }, () => fallbackOppCode);
    oppDeck.forEach((code, idx) => {
      this.mod._ygo_new_card(this.pduel, 1, 0, code, 1, LOCATION.DECK, idx, POS.FACEDOWN_DEFENSE);
    });
    if (config.mode === 'dummy') {
      this.mod._ygo_new_card(
        this.pduel,
        1,
        0,
        fallbackOppCode,
        1,
        LOCATION.MZONE,
        2,
        POS.FACEUP_ATTACK,
      );
    }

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

  queryFieldStats(): FieldStatsUpdate[] {
    if (this.pduel === 0) {
      return [];
    }
    const BUF_SIZE = 4096;
    const bufPtr = this.mod._malloc(BUF_SIZE);
    const flags = QUERY.CODE | QUERY.LEVEL | QUERY.RANK | QUERY.ATTACK | QUERY.DEFENSE;
    const updates: FieldStatsUpdate[] = [];
    try {
      for (const player of [0, 1] as const) {
        const len = this.mod._ygo_query_field_card(
          this.pduel,
          player,
          LOCATION.MZONE,
          flags,
          bufPtr,
          0,
        );
        if (len > 0 && len <= BUF_SIZE) {
          const cards = parseLocationQuery(this.mod.HEAPU8.slice(bufPtr, bufPtr + len));
          if (cards.length > 0) {
            updates.push({ player, location: LOCATION.MZONE, cards });
          }
        }
      }
      return updates;
    } finally {
      this.mod._free(bufPtr);
    }
  }

  dispose(): void {
    if (this.pduel !== 0) {
      this.mod._ygo_end_duel(this.pduel);
      this.pduel = 0;
    }
  }
}
