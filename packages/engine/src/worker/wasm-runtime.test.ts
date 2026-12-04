import { existsSync, readFileSync } from 'node:fs';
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
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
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

  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'executes archetype searcher (IsSetCard + SelectMatchingCard + MSG_SELECT_CARD)',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
      });

      const SEARCHER_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetCategory(0x208)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetTarget(s.target)
  e1:SetOperation(s.activate)
  c:RegisterEffect(e1)
end
function s.filter(c)
  return c:IsSetCard(0x2f) and c:IsType(0x1)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
  if chk==0 then return Duel.IsExistingMatchingCard(s.filter,tp,LOCATION_DECK,0,1,nil) end
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
  local g=Duel.SelectMatchingCard(tp,s.filter,tp,LOCATION_DECK,0,1,1,nil)
  if #g>0 then
    Duel.SendtoHand(g,nil,REASON_EFFECT)
  end
end
`;
      const MONSTER_LUA = `
local s,id=GetID()
function s.initial_effect(c)
end
`;

      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile('/scripts/constant.lua', MINIMAL_CONSTANT_LUA);
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c99000001.lua', SEARCHER_LUA);
      mod.FS.writeFile('/scripts/c99000002.lua', MONSTER_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      // Put Ice Barrier monsters first (bottom of deck) and searchers last (top of deck)
      const deck = [
        ...Array.from({ length: 20 }, () => 99000002),
        ...Array.from({ length: 20 }, () => 99000001),
      ];

      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 7,
        mode: 'goldfish',
        main: deck,
        extra: [],
        cardCatalog: [
          {
            id: 99000001,
            name: 'Test Ice Barrier Searcher',
            frameType: 'spell',
            typeFlags: ['Spell'],
            atk: null,
            def: null,
            level: null,
          },
          {
            id: 99000002,
            setcodes: [0x2f],
            name: 'Test Ice Barrier Monster',
            frameType: 'effect',
            typeFlags: ['Monster', 'Effect'],
            atk: 1200,
            def: 800,
            level: 3,
          },
        ],
      });

      for (const msg of parseEngineMessages(initBuf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      expect(state.activePrompt?.kind).toBe('idle');
      if (state.activePrompt?.kind !== 'idle') return;
      const actIdx = state.activePrompt.actions.activatable.findIndex((c) => c.code === 99000001);
      expect(actIdx).toBeGreaterThanOrEqual(0);

      let buf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'activate', index: actIdx }),
      );
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      let sawSelectCard = false;
      for (
        let i = 0;
        i < 8 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x08, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else if (state.activePrompt.kind === 'select_card') {
          sawSelectCard = true;
          expect(state.activePrompt.candidates.length).toBeGreaterThan(0);
          expect(state.activePrompt.candidates[0]?.code).toBe(99000002);
          buf = runtime.respond(encodePlayerResponse({ kind: 'select_card', indices: [0] }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      expect(sawSelectCard).toBe(true);
      expect(state.players[0].hand).toHaveLength(5); // 5 - 1 spell + 1 searched monster
      expect(state.players[0].hand.some((c) => c.code === 99000002)).toBe(true);
      runtime.dispose();
    },
  );

  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'executes SelectOption (MSG_SELECT_OPTION) cleanly',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
      });

      const OPTION_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetCategory(CATEGORY_DRAW)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetOperation(s.activate)
  c:RegisterEffect(e1)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
  local op=Duel.SelectOption(tp,100,200)
  if op==0 then
    Duel.Draw(tp,1,REASON_EFFECT)
  end
end
`;
      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile('/scripts/constant.lua', MINIMAL_CONSTANT_LUA);
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c99000003.lua', OPTION_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      const deck = Array.from({ length: 40 }, () => 99000003);

      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 9,
        mode: 'goldfish',
        main: deck,
        extra: [],
        cardCatalog: [
          {
            id: 99000003,
            name: 'Test Option Spell',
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

      let buf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'activate', index: 0 }),
      );
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      let sawOption = false;
      for (
        let i = 0;
        i < 8 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x08, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else if (state.activePrompt.kind === 'select_option') {
          sawOption = true;
          expect(state.activePrompt.options).toEqual([100, 200]);
          buf = runtime.respond(encodePlayerResponse({ kind: 'select_option', index: 0 }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      expect(sawOption).toBe(true);
      expect(state.players[0].hand).toHaveLength(5); // 5 - 1 + 1 drawn
      runtime.dispose();
    },
  );

  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'executes SelectUnselectCard, SelectYesNo, SortCard, PayLPCost, and AnnounceAttribute',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
      });

      const FULL_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetCost(s.cost)
  e1:SetOperation(s.activate)
  c:RegisterEffect(e1)
end
function s.cost(e,tp,eg,ep,ev,re,r,rp,chk)
  if chk==0 then return Duel.CheckLPCost(tp,1000) and Duel.IsExistingMatchingCard(Card.IsAbleToGraveAsCost,tp,LOCATION_HAND,0,1,e:GetHandler()) end
  Duel.PayLPCost(tp,1000)
  local g=Duel.GetMatchingGroup(Card.IsAbleToGraveAsCost,tp,LOCATION_HAND,0,e:GetHandler())
  local sg=Group.CreateGroup()
  local tc=g:SelectUnselect(sg,tp,false,false,1,1)
  if tc then sg:AddCard(tc) end
  Duel.SendtoGrave(sg,REASON_COST+REASON_DISCARD)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
  Duel.AnnounceAttribute(tp,1,0x3f)
  Duel.SortDecktop(tp,tp,2)
  if Duel.SelectYesNo(tp,100) then
    Duel.Draw(tp,1,REASON_EFFECT)
  end
end
`;
      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile(
        '/scripts/constant.lua',
        `${MINIMAL_CONSTANT_LUA}\nREASON_COST = 0x0080\nREASON_DISCARD = 0x4000\n`,
      );
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c99000004.lua', FULL_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      const deck = Array.from({ length: 40 }, () => 99000004);

      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 11,
        mode: 'goldfish',
        main: deck,
        extra: [],
        cardCatalog: [
          {
            id: 99000004,
            name: 'Test Full Protocol Spell',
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

      let buf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'activate', index: 0 }),
      );
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      let sawUnselect = false;
      let sawAttrib = false;
      let sawSort = false;
      let sawYesNo = false;

      for (
        let i = 0;
        i < 14 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x08, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'select_unselect_card') {
          sawUnselect = true;
          buf = runtime.respond(encodePlayerResponse({ kind: 'select_unselect_card', index: 0 }));
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else if (state.activePrompt.kind === 'announce_attrib') {
          sawAttrib = true;
          buf = runtime.respond(
            encodePlayerResponse({ kind: 'announce_attrib', attribMask: 0x02 }),
          );
        } else if (state.activePrompt.kind === 'sort_card') {
          sawSort = true;
          expect(state.activePrompt.cards).toHaveLength(2);
          buf = runtime.respond(encodePlayerResponse({ kind: 'sort_card', order: [1, 0] }));
        } else if (state.activePrompt.kind === 'select_yesno') {
          sawYesNo = true;
          buf = runtime.respond(encodePlayerResponse({ kind: 'select_yesno', yes: true }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      expect(sawUnselect).toBe(true);
      expect(sawAttrib).toBe(true);
      expect(sawSort).toBe(true);
      expect(sawYesNo).toBe(true);
      expect(state.lp[0]).toBe(7000);
      expect(state.players[0].hand).toHaveLength(4);
      runtime.dispose();
    },
  );

  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'spawns registered Token cards via Duel.CreateToken + SpecialSummon',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
      });

      const TOKEN_SPAWNER_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetOperation(s.activate)
  c:RegisterEffect(e1)
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
  local token=Duel.CreateToken(tp,44308318)
  Duel.SpecialSummon(token,0,tp,tp,false,false,POS_FACEUP)
end
`;
      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile('/scripts/constant.lua', `${MINIMAL_CONSTANT_LUA}\nPOS_FACEUP = 0x5\n`);
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c99000005.lua', TOKEN_SPAWNER_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      const deck = Array.from({ length: 40 }, () => 99000005);

      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 5,
        mode: 'goldfish',
        main: deck,
        extra: [],
        cardCatalog: [
          {
            id: 99000005,
            name: 'Test Token Spawner',
            frameType: 'spell',
            typeFlags: ['Spell'],
            atk: null,
            def: null,
            level: null,
          },
          {
            id: 44308318,
            setcodes: [0x2f],
            name: 'Ice Barrier Token',
            frameType: 'token',
            typeFlags: ['Monster', 'Normal', 'Token'],
            attribute: 'WATER',
            race: 'Aqua',
            atk: 0,
            def: 0,
            level: 1,
          },
        ],
      });

      for (const msg of parseEngineMessages(initBuf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      let buf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'activate', index: 0 }),
      );
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      for (
        let i = 0;
        i < 10 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          const isMzone = (state.activePrompt.fieldMask & 0x1f) !== 0x1f;
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: isMzone ? 0x04 : 0x08, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else if (state.activePrompt.kind === 'select_position') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'select_position', position: 0x01 }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      expect(state.players[0].mmz.some((slot) => slot?.code === 44308318)).toBe(true);
      runtime.dispose();
    },
  );

  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'queries live monster level and ATK/DEF via _ygo_query_field_card after EFFECT_UPDATE_LEVEL and EFFECT_UPDATE_ATTACK',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
      });

      const BUFF_SPELL_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetTarget(s.target)
  e1:SetOperation(s.activate)
  c:RegisterEffect(e1)
end
function s.filter(c)
  return c:IsFaceup() and c:IsType(TYPE_MONSTER)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
  if chk==0 then return Duel.IsExistingMatchingCard(s.filter,tp,LOCATION_MZONE,0,1,nil) end
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
  local tc=Duel.GetMatchingGroup(s.filter,tp,LOCATION_MZONE,0,nil):GetFirst()
  if not tc then return end
  local e1=Effect.CreateEffect(e:GetHandler())
  e1:SetType(EFFECT_TYPE_SINGLE)
  e1:SetCode(EFFECT_UPDATE_LEVEL)
  e1:SetValue(3)
  e1:SetReset(RESET_EVENT+RESETS_STANDARD)
  tc:RegisterEffect(e1)
  local e2=Effect.CreateEffect(e:GetHandler())
  e2:SetType(EFFECT_TYPE_SINGLE)
  e2:SetCode(EFFECT_UPDATE_ATTACK)
  e2:SetValue(500)
  e2:SetReset(RESET_EVENT+RESETS_STANDARD)
  tc:RegisterEffect(e2)
end
`;
      const TARGET_MONSTER_LUA = `
local s,id=GetID()
function s.initial_effect(c)
end
`;
      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile(
        '/scripts/constant.lua',
        `${MINIMAL_CONSTANT_LUA}
TYPE_MONSTER = 0x1
EFFECT_TYPE_SINGLE = 0x0001
EFFECT_UPDATE_ATTACK = 100
EFFECT_UPDATE_LEVEL = 130
RESET_EVENT = 0x1000
RESETS_STANDARD = 0x1fe0000
`,
      );
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c99000006.lua', BUFF_SPELL_LUA);
      mod.FS.writeFile('/scripts/c99000007.lua', TARGET_MONSTER_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      // Put monster first (drawn in opening hand) and spell in deck/hand
      const deck = [
        ...Array.from({ length: 20 }, () => 99000007),
        ...Array.from({ length: 18 }, () => 99000006),
        99000007,
        99000006,
      ];

      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 1,
        mode: 'goldfish',
        main: deck,
        extra: [],
        cardCatalog: [
          {
            id: 99000006,
            name: 'Test Buff Spell',
            frameType: 'spell',
            typeFlags: ['Spell'],
            atk: null,
            def: null,
            level: null,
          },
          {
            id: 99000007,
            name: 'Test Lv2 Monster',
            frameType: 'effect',
            typeFlags: ['Monster', 'Effect'],
            atk: 1000,
            def: 400,
            level: 2,
          },
        ],
      });
      for (const msg of parseEngineMessages(initBuf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      // Summon 99000007
      expect(state.activePrompt?.kind).toBe('idle');
      if (state.activePrompt?.kind !== 'idle') return;
      const summonIdx = state.activePrompt.actions.summonable.findIndex((c) => c.code === 99000007);
      expect(summonIdx).toBeGreaterThanOrEqual(0);

      let buf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'summon', index: summonIdx }),
      );
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }
      for (
        let i = 0;
        i < 6 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x04, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      // Activate 99000006
      expect(state.activePrompt?.kind).toBe('idle');
      if (state.activePrompt?.kind !== 'idle') return;
      const actIdx = state.activePrompt.actions.activatable.findIndex((c) => c.code === 99000006);
      expect(actIdx).toBeGreaterThanOrEqual(0);

      buf = runtime.respond(
        encodePlayerResponse({ kind: 'idle', action: 'activate', index: actIdx }),
      );
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }
      for (
        let i = 0;
        i < 6 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_place') {
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x08, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      const updates = runtime.queryFieldStats();
      expect(updates.length).toBeGreaterThan(0);
      for (const u of updates) {
        ({ state } = applyEngineMessage(state, {
          type: 'field_stats',
          player: u.player,
          location: u.location,
          cards: u.cards,
        }));
      }

      const summoned = state.players[0].mmz[0];
      expect(summoned?.code).toBe(99000007);
      expect(summoned?.currentLevel).toBe(5);
      expect(summoned?.currentAtk).toBe(1500);
      expect(summoned?.currentDef).toBe(400);
      runtime.dispose();
    },
  );

  it.skipIf(!existsSync(WASM_MJS_PATH) || !existsSync(WASM_BIN_PATH))(
    'sets Trap Monster from hand, activates same turn from SZONE by discarding, and summons to MZONE with registered stats',
    async () => {
      const modFactory = (await import(pathToFileURL(WASM_MJS_PATH).href)) as {
        default: (opts: {
          locateFile: (path: string) => string;
          wasmBinary: Uint8Array;
        }) => Promise<OcgCoreModuleLike>;
      };
      const mod = await modFactory.default({
        locateFile: () => WASM_BIN_PATH,
        wasmBinary: readFileSync(WASM_BIN_PATH),
      });

      const TRAP_MONSTER_LUA = `
local s,id=GetID()
function s.initial_effect(c)
  local e1=Effect.CreateEffect(c)
  e1:SetType(EFFECT_TYPE_ACTIVATE)
  e1:SetCode(EVENT_FREE_CHAIN)
  e1:SetCost(s.cost)
  e1:SetTarget(s.tg)
  e1:SetOperation(s.op)
  c:RegisterEffect(e1)
  local e2=Effect.CreateEffect(c)
  e2:SetType(0x1)
  e2:SetProperty(0x100)
  e2:SetCode(16)
  e2:SetValue(function(e,c) e:SetLabel(1) end)
  e2:SetCondition(function(e) return Duel.IsExistingMatchingCard(s.cfilter,e:GetHandlerPlayer(),0x2,0,1,nil) end)
  c:RegisterEffect(e2)
  e1:SetLabelObject(e2)
end
function s.cfilter(c)
  return (c:GetType()&0x4)==0x4 and c:IsDiscardable()
end
function s.cost(e,tp,eg,ep,ev,re,r,rp,chk)
  local lo=e:GetLabelObject()
  if chk==0 then lo:SetLabel(0) return true end
  if lo:GetLabel()>0 then
    lo:SetLabel(0)
    Duel.DiscardHand(tp,s.cfilter,1,1,0x4080)
  end
end
function s.tg(e,tp,eg,ep,ev,re,r,rp,chk)
  if chk==0 then return Duel.GetLocationCount(tp,0x4)>0 end
end
function s.op(e,tp,eg,ep,ev,re,r,rp)
  local c=e:GetHandler()
  if c:IsRelateToEffect(e) and Duel.GetLocationCount(tp,0x4)>0 then
    c:AddMonsterAttribute(0x10)
    Duel.SpecialSummonStep(c,0,tp,tp,true,false,0x4)
    c:AddMonsterAttributeComplete()
    Duel.SpecialSummonComplete()
  end
end
`;

      mod.FS.mkdirTree('/scripts');
      mod.FS.writeFile('/scripts/constant.lua', MINIMAL_CONSTANT_LUA);
      mod.FS.writeFile('/scripts/utility.lua', MINIMAL_UTILITY_LUA);
      mod.FS.writeFile('/scripts/c99000008.lua', TRAP_MONSTER_LUA);

      const runtime = new OcgCoreWasmRuntime(mod);
      let state = createInitialDuelState();
      const initBuf = runtime.init({
        seed: 55,
        mode: 'goldfish',
        main: Array.from({ length: 40 }, () => 99000008),
        extra: [],
        cardCatalog: [
          {
            id: 99000008,
            name: 'Trap Monster Test',
            frameType: 'trap',
            typeFlags: ['Trap'],
            setcodes: [0x8a, 0x89],
            attribute: 'EARTH',
            race: 'Plant',
            atk: 400,
            def: 2400,
            level: 4,
          },
        ],
      });

      for (const msg of parseEngineMessages(initBuf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      // In hand: settable as Spell/Trap, NOT activatable directly from hand
      expect(state.activePrompt?.kind).toBe('idle');
      if (state.activePrompt?.kind !== 'idle') return;
      expect(state.activePrompt.actions.spellSettable.length).toBe(5);
      expect(state.activePrompt.actions.activatable.length).toBe(0);

      // Set to SZONE
      let buf = runtime.respond(encodePlayerResponse({ kind: 'idle', action: 'sset', index: 0 }));
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }
      if (state.activePrompt?.kind === 'select_place') {
        buf = runtime.respond(
          encodePlayerResponse({
            kind: 'select_place',
            places: [{ player: 0, location: 0x08, sequence: 0 }],
          }),
        );
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }
      for (
        let i = 0;
        i < 4 && state.activePrompt !== null && state.activePrompt.kind === 'chain';
        i += 1
      ) {
        buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      // Now activatable from SZONE (location 0x08) on the same turn
      expect(state.activePrompt?.kind).toBe('idle');
      if (state.activePrompt?.kind !== 'idle') return;
      expect(state.activePrompt.actions.activatable).toHaveLength(1);
      expect(state.activePrompt.actions.activatable[0]?.location).toBe(0x08);

      buf = runtime.respond(encodePlayerResponse({ kind: 'idle', action: 'activate', index: 0 }));
      for (const msg of parseEngineMessages(buf)) {
        ({ state } = applyEngineMessage(state, msg));
      }

      // Discard 1 Normal Trap as cost, then resolve into MZONE
      for (
        let i = 0;
        i < 8 && state.activePrompt !== null && state.activePrompt.kind !== 'idle';
        i += 1
      ) {
        if (state.activePrompt.kind === 'select_card') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'select_card', indices: [0] }));
        } else if (state.activePrompt.kind === 'select_place') {
          buf = runtime.respond(
            encodePlayerResponse({
              kind: 'select_place',
              places: [{ player: 0, location: 0x04, sequence: 0 }],
            }),
          );
        } else if (state.activePrompt.kind === 'chain') {
          buf = runtime.respond(encodePlayerResponse({ kind: 'chain', index: null }));
        } else {
          break;
        }
        for (const msg of parseEngineMessages(buf)) {
          ({ state } = applyEngineMessage(state, msg));
        }
      }

      const updates = runtime.queryFieldStats();
      expect(updates.length).toBeGreaterThan(0);
      for (const u of updates) {
        ({ state } = applyEngineMessage(state, {
          type: 'field_stats',
          player: u.player,
          location: u.location,
          cards: u.cards,
        }));
      }

      const summoned = state.players[0].mmz[0];
      expect(summoned?.code).toBe(99000008);
      expect(summoned?.currentLevel).toBe(4);
      expect(summoned?.currentAtk).toBe(400);
      expect(summoned?.currentDef).toBe(2400);
      runtime.dispose();
    },
  );
});
