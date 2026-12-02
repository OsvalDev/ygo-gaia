import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { encodePlayerResponse } from '../protocol/encoder.js';
import { parseEngineMessages } from '../protocol/parser.js';
import { applyEngineMessage, createInitialDuelState } from '../state/reducer.js';

import { OcgCoreWasmRuntime, type OcgCoreModuleLike } from './wasm-runtime.js';

const WASM_MJS_PATH = resolve(import.meta.dirname, '../../../../apps/web/public/wasm/ocgcore.mjs');
const WASM_BIN_PATH = resolve(import.meta.dirname, '../../../../apps/web/public/wasm/ocgcore.wasm');

const MINIMAL_CONSTANT_LUA = `
LOCATION_DECK = 0x01
LOCATION_HAND = 0x02
LOCATION_MZONE = 0x04
LOCATION_SZONE = 0x08
LOCATION_GRAVE = 0x10
LOCATION_REMOVED = 0x20
LOCATION_EXTRA = 0x40
EVENT_FREE_CHAIN = 1002
EFFECT_TYPE_ACTIVATE = 0x0010
CATEGORY_DRAW = 0x10000
REASON_EFFECT = 0x0040
PLAYER_NONE = 2
`;

const MINIMAL_UTILITY_LUA = `
function GetID()
  return self_table, self_code
end
Auxiliary = {}
aux = Auxiliary
`;

// Real Yu-Gi-Oh! Lua script structure for Pot of Greed (55144522): Draw 2 cards.
const POT_OF_GREED_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetCategory(CATEGORY_DRAW)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetTarget(s.target)
  e1:SetOperation(s.activate)
  c:RegisterEffect(e1)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
  if chk==0 then return Duel.IsPlayerCanDraw(tp,2) end
  Duel.SetOperationInfo(0,CATEGORY_DRAW,nil,0,tp,2)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
  Duel.Draw(tp,2,REASON_EFFECT)
end
`;

describe('OcgCoreWasmRuntime (real ocgcore.wasm + Lua execution)', () => {
  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'boots real ocgcore.wasm and executes c55144522.lua (Pot of Greed draws 2 cards)',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: { locateFile: (path: string) => string }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
      });

      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile('/scripts/constant.lua', MINIMAL_CONSTANT_LUA);
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c55144522.lua', POT_OF_GREED_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      const deck = Array.from({ length: 40 }, () => 55144522);

      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 12345,
        mode: 'goldfish',
        main: deck,
        extra: [],
        cardCatalog: [
          {
            id: 55144522,
            name: 'Pot of Greed',
            frameType: 'spell',
            typeFlags: ['Spell'],
            atk: null,
            def: null,
            level: null,
          },
        ],
      });

      for (const msg of parseEngineMessages(initBuf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      expect(state.started).toBe(true);
      expect(state.players[0].hand).toHaveLength(5);
      expect(state.activePrompt?.kind).toBe('idle');
      if (state.activePrompt?.kind === 'idle') {
        expect(state.activePrompt.actions.activatable.length).toBeGreaterThan(0);
      }

      // Activate Pot of Greed from hand
      const actBuf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'activate', index: 0 }),
      );
      for (const msg of parseEngineMessages(actBuf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      // Handle zone placement and chain windows until the Lua effect resolves
      for (
        let i = 0;
        i < 6 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          const resBuf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x08, sequence: 0 }],
            }),
          );
          for (const msg of parseEngineMessages(resBuf)) {
            ({ state } = applyEngineMessage(state, msg));
          }
        } else if (state.activePrompt.kind === 'chain') {
          const resBuf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
          for (const msg of parseEngineMessages(resBuf)) {
            ({ state } = applyEngineMessage(state, msg));
          }
        } else {
          break;
        }
      }

      // Started with 5 cards, activated 1 Pot of Greed (-1), drew 2 from Lua (+2) = 6 cards in hand
      expect(state.players[0].hand).toHaveLength(6);
      runtime.dispose();
    },
  );
});
