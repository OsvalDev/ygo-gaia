# `@ygo-gaia/engine` — `ocgcore-wasm` Rules Engine & Protocol Reference

**Status:** Implemented (M5 Solo Duel + full `edo9300/ygopro-core` v11 interactive protocol)  
**Spec:** [009-engine-solo-mode](../../docs/specs/009-engine-solo-mode/spec.md) · **ADR:** [0012-ocgcore-wasm-and-script-delivery](../../docs/adr/0012-ocgcore-wasm-and-script-delivery.md)

---

## 1. Upstream Versions & Build Configuration

| Component        | Version / Source                                                          | Notes                                                                                                         |
| ---------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Rules core       | [`edo9300/ygopro-core`](https://github.com/edo9300/ygopro-core)           | **v11 (`OCG_*` C API)** (`ocgapi.h` / `ocgapi_types.h`), Master Rule 5 (`OCG_MR5_FLAGS = 0x5fc00`)            |
| Lua VM           | **Lua 5.4.7**                                                             | Compiled as C++ (`-x c++ -fexceptions`) alongside `ygopro-core` so C++ stack unwinding in Lua works in WASM   |
| WASM toolchain   | **Emscripten 3.1.70**                                                     | `-sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker -sFORCE_FILESYSTEM=1` ([Dockerfile](wasm/Dockerfile)) |
| C/WASM bridge    | [`packages/engine/wasm/bridge.cpp`](wasm/bridge.cpp)                      | Exposes `ygo_register_card`, `ygo_create_duel`, `ygo_new_card`, `ygo_start_duel`, `ygo_process`, etc.         |
| Card Lua scripts | [`ProjectIgnis/CardScripts`](https://github.com/ProjectIgnis/CardScripts) | Core scripts (`constant.lua`, `utility.lua`, `proc_*.lua`) + per-card `c<id>.lua`                             |
| Card database    | [`ProjectIgnis/BabelCDB`](https://github.com/ProjectIgnis/BabelCDB)       | Authoritative `id`, `alias`, `setcodes` (64-bit → 4×16-bit), `type`, `attribute`, `race`, `level`, stats      |

> **Note (Node tests):** Because `ocgcore.wasm` is compiled with `-sENVIRONMENT=web,worker` (no Node `fs` import in `ocgcore.mjs`), Node unit tests (`worker/wasm-runtime.test.ts`) pass `wasmBinary` explicitly to the Emscripten factory.

---

## 2. End-to-End Connection Architecture

```
DuelPage (/duel)
  └─ DuelEngineClient (client.ts) — registers Main/Extra + all card.isToken entries
       └─ ES Module Web Worker (worker/duel.worker.ts, Vite worker.format = 'es')
            ├─ EngineAssetLoader (worker/assets.ts)
            │    ├─ Prod: fetches manifest.engine from Cloudflare R2
            │    └─ Dev:  fetches /dev-engine/* (pnpm dev:engine)
            │    * Resolves card.alias → loads base c<alias>.lua for alt-arts
            │    * Mounts coreScripts + c<id>.lua into Emscripten mod.FS (/scripts/)
            ├─ OcgCoreWasmRuntime (worker/wasm-runtime.ts)
            │    ├─ Encodes CardMeta + setcodes (worker/card-data.ts) → _ygo_register_card
            │    ├─ Runs _ygo_start_duel / _ygo_process / _ygo_get_message / _ygo_set_response*
            │    └─ queryFieldStats() (OCG_DuelQueryLocation → protocol/query.ts parseLocationQuery)
            │         emits `field_stats` updates for MZONE live Level/Rank/ATK/DEF
            ├─ ScriptedRulesRuntime (worker/runtime.ts) — offline fallback if scripts missing
            └─ computeAutoPassResponse (worker/controller.ts)
                 * Auto-passes player === 1 prompts (Goldfish / Dummy)
                 * Auto-passes empty non-forced SELECT_CHAIN windows for player === 0
                 ↓ postMessage(Uint8Array | field_stats)
  parseEngineMessages (protocol/parser.ts)
       ↓
  applyEngineMessage (state/reducer.ts) → DuelCardSlot (currentLevel/Rank/Atk/Def)
       ↓
  DuelBoardView (direct-on-board idle/battle/select_place actions) + DuelPromptPanel (<dialog> modals)
```

---

## 3. Interactive Prompts (`MSG_*` → Player Response)

Every prompt below uses **exact `edo9300/ygopro-core` v11 binary widths** verified against `playerop.cpp` and `ocgcore.wasm`:

| ID  | Message                | Mechanic & Card Examples                                                              | Binary Input Format (v11)                                                                                                                                                             | Response Format (`set_responsei` / `set_responseb`)                        | Status          |
| --- | ---------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------- |
| 10  | `SELECT_BATTLECMD`     | Battle Phase attacks, Quick Effects in BP, MP2/EP                                     | `p(u8)`, `actCount(u32)` + `[code(u32), con(u8), loc(u8), seq(u32), desc(u64), mode(u8)]`, `atkCount(u32)` + `[code(u32), con(u8), loc(u8), seq(u8), direct(u8)]`, `m2(u8)`, `ep(u8)` | `set_responsei`: `type \| (index << 16)` (`0=act, 1=atk, 2=mp2, 3=ep`)     | **Implemented** |
| 11  | `SELECT_IDLECMD`       | Main Phase Summon, Sp.Summon, Reposition, Set Monster/ST, Activate, BP/EP/Shuffle     | `p(u8)`, summon/sp/mset/sset `[code(u32), con(u8), loc(u8), seq(u32)]`, repo `[..., seq(u8)]`, act `[..., seq(u32), desc(u64), mode(u8)]`, `bp(u8)`, `ep(u8)`, `shf(u8)`              | `set_responsei`: `type \| (index << 16)` (`0..8`)                          | **Implemented** |
| 12  | `SELECT_EFFECTYN`      | Optional Trigger / Quick Effect confirmation ("Activate X?")                          | `p(u8)`, `code(u32)`, `loc_info(10B)`, `desc(u64)`                                                                                                                                    | `set_responsei`: `1` (Yes) or `0` (No)                                     | **Implemented** |
| 13  | `SELECT_YESNO`         | Yes/No effect decisions during resolution                                             | `p(u8)`, `desc(u64)`                                                                                                                                                                  | `set_responsei`: `1` (Yes) or `0` (No)                                     | **Implemented** |
| 14  | `SELECT_OPTION`        | Choose 1 of N effect modes (e.g., _Runick Tip_, _Triple Tactics Talent_)              | `p(u8)`, `count(u8)`, `options[count](u64)`                                                                                                                                           | `set_responsei`: `index` (`0..count-1`)                                    | **Implemented** |
| 15  | `SELECT_CARD`          | Search Deck, target on field/GY, discard/banish (_Medallion of the Ice Barrier_)      | `p(u8)`, `cancel(u8)`, `min(u32)`, `max(u32)`, `count(u32)` + `[code(u32), loc_info(u8,u8,u32,u32)]`                                                                                  | `set_responseb`: `[int32(-1)]` or `[int32(0), int32(len), ...int32]`       | **Implemented** |
| 16  | `SELECT_CHAIN`         | Chain window responses (CL1, CL2, ...)                                                | `p(u8)`, `spec(u8)`, `forced(u8)`, `hint0(u32)`, `hint1(u32)`, `count(u32)` + `[code(u32), loc_info(10B), desc(u64), etype(u8)]`                                                      | `set_responsei`: `-1` (Pass) or `index`                                    | **Implemented** |
| 18  | `SELECT_PLACE`         | Choose Monster / Spell-Trap / Extra Monster Zone on placement                         | `p(u8)`, `count(u8)`, `fieldMask(u32)` (0 = available bit)                                                                                                                            | `set_responseb`: `[player(u8), location(u8), sequence(u8)]` × count        | **Implemented** |
| 19  | `SELECT_POSITION`      | Choose Attack / Face-up Defense / Face-down Defense                                   | `p(u8)`, `code(u32)`, `positionsMask(u8)`                                                                                                                                             | `set_responsei`: `POS` bit (`0x1`, `0x4`, `0x8`)                           | **Implemented** |
| 20  | `SELECT_TRIBUTE`       | Tribute Summon / Tribute costs                                                        | `p(u8)`, `cancel(u8)`, `min(u32)`, `max(u32)`, `count(u32)` + `[code(u32), con(u8), loc(u8), seq(u32), rel(u8)]`                                                                      | `set_responseb`: `[int32(-1)]` or `[int32(0), int32(len), ...int32]`       | **Implemented** |
| 21  | `SORT_CHAIN`           | SEGOC ordering of simultaneous Trigger effects                                        | `p(u8)`, `count(u32)` + `[code(u32), con(u8), loc(u32), seq(u32)]`                                                                                                                    | `set_responseb`: `[int8(-1)]` (default) or `int8[count]` permutation       | **Implemented** |
| 22  | `SELECT_COUNTER`       | Remove Spell / Bushido / etc. counters from cards (_Endymion_, _Gateway of the Six_)  | `p(u8)`, `counterType(u16)`, `count(u16)`, `cards(u32)` + `[code(u32), con(u8), loc(u8), seq(u8), avail(u16)]`                                                                        | `set_responseb`: `int16[cards.length]` counts                              | **Implemented** |
| 23  | `SELECT_SUM`           | **Synchro & Ritual** exact/excess material level sum (_Trishula_, _Chaos Form_)       | `p(u8)`, `selectMax(u8)`, `acc(u32)`, `min(u32)`, `max(u32)`, `must(u32)` + `[code,loc_info,val(u32)]`, `cand(u32)` + `[...]`                                                         | `set_responseb`: `[int32(0), int32(len), ...int32]` (`candidates` idx)     | **Implemented** |
| 24  | `SELECT_DISFIELD`      | Disable/lock field zones (e.g., _Kashtira Shangri-Ira_, _Ground Collapse_)            | Same as `SELECT_PLACE`                                                                                                                                                                | Same as `SELECT_PLACE`                                                     | **Implemented** |
| 25  | `SORT_CARD`            | Reorder Deck top/bottom (_Runick Fountain_, _Pot of Prosperity_, _Spyral_)            | Same as `SORT_CHAIN`                                                                                                                                                                  | Same as `SORT_CHAIN`                                                       | **Implemented** |
| 26  | `SELECT_UNSELECT_CARD` | Iterative group selection (_Revealer of the Ice Barrier_ cost, _SelectUnselectGroup_) | `p(u8)`, `finish(u8)`, `cancel(u8)`, `min(u32)`, `max(u32)`, `sel(u32)` + `[...]`, `unsel(u32)` + `[...]`                                                                             | `set_responseb`: `[int32(-1)]` (finish/cancel) or `[int32(1), int32(idx)]` | **Implemented** |
| 140 | `ANNOUNCE_RACE`        | Declare Monster Type(s) (_There Can Be Only One_ / _DNA Surgery_)                     | `p(u8)`, `count(u8)`, `availableMask(u64)`                                                                                                                                            | `set_responseb`: `uint64` selected race bitmask                            | **Implemented** |
| 141 | `ANNOUNCE_ATTRIB`      | Declare Attribute(s) (_Gozen Match_ / _Barrier Statue_ / _DNA Transplant_)            | `p(u8)`, `count(u8)`, `availableMask(u32)`                                                                                                                                            | `set_responsei`: `uint32` selected attribute bitmask                       | **Implemented** |
| 142 | `ANNOUNCE_CARD`        | Declare card name (_Crossout Designator_, _Prohibition_, _Psi-Blocker_)               | `p(u8)`, `opcodeCount(u8)`, `opcodes(u64[])`                                                                                                                                          | `set_responsei`: declared card passcode (`code`)                           | **Implemented** |
| 143 | `ANNOUNCE_NUMBER`      | Declare a number (_Reasoning_, _Monster Gate_, _Level_ choices)                       | `p(u8)`, `count(u8)`, `options(u64[])`                                                                                                                                                | `set_responsei`: `index` (`0..count-1`)                                    | **Implemented** |
| 132 | `ROCK_PAPER_SCISSORS`  | RPS mini-game (only if Lua invokes `Duel.RockPaperScissors`)                          | `player(u8)`                                                                                                                                                                          | `set_responsei`: `1=Rock, 2=Paper, 3=Scissors`                             | **Pending**     |

---

## 4. Board State & Lifecycle Messages (`MSG_*`)

### Implemented in `parser.ts` + `reducer.ts`

- `START` (4), `WIN` (5), `NEW_TURN` (40), `NEW_PHASE` (41)
- `DRAW` (90), `MOVE` (50), `POS_CHANGE` (53), `SET` (54), `SUMMONING` (60), `SPSUMMONING` (62)
- `CHAINING` (70), `CHAIN_SOLVING` (72), `CHAIN_SOLVED` (73), `CHAIN_END` (74)
- `DAMAGE` (91), `RECOVER` (92), `PAY_LPCOST` (100), `LPUPDATE` (94)

### Non-blocking / Informational Messages (safely ignored as `unknown` today)

`ocgcore` enforces all rules internally regardless of whether these visual/log notifications are rendered; adding them is purely cosmetic/informational:

- **Hints & Reveals:** `MSG_HINT` (2), `MSG_CONFIRM_DECKTOP` (30), `MSG_CONFIRM_CARDS` (31), `MSG_CONFIRM_EXTRATOP` (42), `MSG_CARD_SELECTED` (80), `MSG_RANDOM_SELECTED` (81), `MSG_BECOME_TARGET` (83), `MSG_CARD_TARGET` (96)
- **Shuffles & Deck Order:** `MSG_SHUFFLE_DECK` (32), `MSG_SHUFFLE_HAND` (33), `MSG_REFRESH_DECK` (34), `MSG_SWAP_GRAVE_DECK` (35), `MSG_SHUFFLE_SET_CARD` (36), `MSG_REVERSE_DECK` (37), `MSG_DECK_TOP` (38), `MSG_SHUFFLE_EXTRA` (39)
- **Combat & Field Details:** `MSG_SWAP` (55), `MSG_FIELD_DISABLED` (56), `MSG_FLIPSUMMONING` (64), `MSG_EQUIP` (93), `MSG_UNEQUIP` (95), `MSG_ADD_COUNTER` (101), `MSG_REMOVE_COUNTER` (102), `MSG_ATTACK` (110), `MSG_BATTLE` (111), `MSG_ATTACK_DISABLED` (112), `MSG_DAMAGE_STEP_START` (113), `MSG_DAMAGE_STEP_END` (114)
- **Randomness & Chain Status:** `MSG_CHAIN_NEGATED` (75), `MSG_CHAIN_DISABLED` (76), `MSG_MISSED_EFFECT` (120), `MSG_TOSS_COIN` (130), `MSG_TOSS_DICE` (131)

---

## 5. Known UI Polish Opportunities

- **`strings.conf` description resolution:** `MSG_SELECT_OPTION`, `MSG_SELECT_YESNO`, and `MSG_SELECT_EFFECTYN` expose numeric `descriptionId`s; bundling `strings.conf` / CDB `texts.str1..16` will let the UI show exact effect labels instead of `Option 1`, `Option 2`.
- **Counter badges & Xyz material overlays:** `DuelCardSlot` tracks `overlayCodes`, and `ADD_COUNTER`/`REMOVE_COUNTER` can be projected onto slots for Spell/Bushido counter indicators.
- **Reveal / Coin / Dice log entries:** Projecting `CONFIRM_CARDS`, `TOSS_COIN`, and `TOSS_DICE` into `DuelLogEntry` will make excavated/randomized effects visible in the Duel Log.
