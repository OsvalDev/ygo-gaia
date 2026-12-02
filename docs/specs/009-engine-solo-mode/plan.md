# Plan 009: Engine solo mode

- **Spec:** [spec.md](spec.md)
- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01

## Technical approach

Implement a rules-enforced solo duel engine by compiling a pinned revision of `edo9300/ygopro-core` to WebAssembly via Emscripten (`packages/engine/wasm/`), extending `packages/card-data` to publish `cards.<version>.cdb` and lazy-loadable Lua scripts to R2, building a pure TypeScript binary protocol parser/encoder and duel state reducer (`packages/engine/src/protocol/`, `packages/engine/src/state/`), isolating execution inside a dedicated module Web Worker (`packages/engine/src/worker/`), and mounting a lazy-loaded `/duel` route (`apps/web/src/features/duel/`) that reuses the M4 Sandbox board components ([ADR 0011](../../adr/0011-sandbox-board-rendering.md), [ADR 0012](../../adr/0012-ocgcore-wasm-and-script-delivery.md)).

### 1. Reproducible `ocgcore-wasm` Emscripten build (`FR-001`, `AC-1.1`, `NFR-004`)

- `packages/engine/wasm/`:
  - Pin `edo9300/ygopro-core` commit SHA and Emscripten SDK version in a `Dockerfile` and `build.sh` script.
  - Implement `bridge.cpp` exporting C ABI functions (`ygo_create_duel`, `ygo_start_duel`, `ygo_process`, `ygo_set_responsei`, `ygo_set_responseb`, `ygo_query_field_card`, `ygo_get_message`, `ygo_end_duel`) plus Emscripten callbacks for `card_reader` (reading from mounted `cards.cdb` via SQLite or pre-indexed binary lookup) and `script_reader` (reading `/scripts/c<id>.lua` and `/scripts/utility.lua` from Emscripten `FS`).
  - Compile with `-sMODULARIZE=1 -sEXPORT_ES6=1 -sALLOW_MEMORY_GROWTH=1 -sENVIRONMENT=worker` to produce `ocgcore.wasm` and `ocgcore.mjs`.
  - Add a GitHub Actions workflow (`.github/workflows/build-wasm.yml`) or build verification job so the WASM artifact is reproducible and AGPL-3.0 corresponding source is always in-repo.

### 2. Pipeline for `cards.cdb` & lazy Lua scripts (`FR-002`, `AC-1.2`, `AC-2.1`)

- `packages/deck-core/src/manifest.ts`:
  - Extend `CardManifest` with optional engine asset metadata (`cdbUrl`, `scriptsCoreUrl`, `scriptsBaseUrl`, `scriptsSha256`) while keeping backward compatibility with M1–M4 manifests.
- `packages/card-data`:
  - Extend `sync-cards.yml` and CLI publisher (`src/publish/`) to upload:
    - `data/cards.<version>.cdb` (BabelCDB SQLite database matching the manifest version).
    - `scripts/core.<version>.json` (compact map of `constant.lua`, `utility.lua`, and `proc_*.lua`).
    - `scripts/<version>/c<id>.lua` (individual per-card scripts from Project Ignis `CardScripts`).
  - Maintain fixture equivalents for offline unit and E2E tests.

### 3. Pure TypeScript binary protocol & duel state (`FR-003`, `FR-004`, `AC-2.2`, `NFR-001`)

- `packages/engine/src/protocol/`:
  - `reader.ts` / `writer.ts`: Bounds-checked `DataView` / `Uint8Array` binary reader and writer (zero `any`, explicit error handling).
  - `constants.ts`: `ocgcore` message IDs (`MSG_*`), locations (`LOCATION_*`), positions (`POS_*`), and player response formats.
  - `parser.ts`: Pure `parseEngineMessages(payload: Uint8Array): EngineMessage[]` decoding duel events (`MSG_START`, `MSG_DRAW`, `MSG_MOVE`, `MSG_POS_CHANGE`, `MSG_SET`, `MSG_SUMMONING`, `MSG_SPSUMMONING`, `MSG_CHAINING`, `MSG_CHAIN_SOLVING`, `MSG_CHAIN_SOLVED`, `MSG_DAMAGE`, `MSG_RECOVER`, `MSG_NEW_TURN`, `MSG_NEW_PHASE`, `MSG_WIN`) and decision prompts (`MSG_SELECT_IDLECMD`, `MSG_SELECT_BATTLECMD`, `MSG_SELECT_CHAIN`, `MSG_SELECT_CARD`, `MSG_SELECT_TRIBUTE`, `MSG_SELECT_PLACE`, `MSG_SELECT_DISFIELD`, `MSG_SELECT_POSITION`, `MSG_SELECT_OPTION`, `MSG_SELECT_YESNO`, `MSG_SELECT_EFFECTYN`, `MSG_SELECT_SUM`, `MSG_SELECT_UNSELECT_CARD`).
  - `encoder.ts`: Pure `encodePlayerResponse(prompt, choice): number | Uint8Array` generating valid `set_responsei` / `set_responseb` payloads.
- `packages/engine/src/state/`:
  - `types.ts`: `DuelBoardState` (player & opponent `mmz`, `stz`, `emz`, `field`, `gy`, `banished`, `mainDeck`, `extraDeck`, `hand`, LP, turn, phase, chainLinks), `DuelPrompt`, `DuelLogEntry`.
  - `reducer.ts`: Pure `applyEngineMessage(state, message)` updating board state, active prompt, duel log, and generating human-readable `aria-live` announcements.

### 4. Dedicated Web Worker, caching & Goldfish/Dummy controller (`FR-005`, `FR-006`, `AC-2.1`, `AC-3.1`, `AC-3.2`, `NFR-003`)

- `packages/engine/src/worker/assets.ts`:
  - Fetches `ocgcore.wasm`, `cards.cdb`, `core.<version>.json`, and deck `c<id>.lua` files from R2/origin; caches them in Cache Storage / IndexedDB keyed by manifest version; mounts them into Emscripten `FS`.
  - Resolves missing `c<id>.lua` on demand (e.g., tokens/referenced cards) when `ocgcore` requests a script not in the initial deck list.
- `packages/engine/src/worker/duel.worker.ts`:
  - Runs the `ocgcore` loop (`process()`), drains `get_message()`, parses messages, and posts `EngineWorkerResponse` to the main thread.
  - Auto-passes opponent prompts (`player === 1`) in both **Goldfish** (empty/passive opponent) and **Dummy Opponent** (opponent loaded with a basic targetable deck/board that always passes priority/chains).
- `packages/engine/src/client.ts`:
  - `DuelEngineClient` wrapping the module Worker with typed promises/subscriptions (`init`, `step`, `respond`, `dispose`).

### 5. Lazy-loaded `/duel` UI, M4 board reuse & accessibility (`FR-007`..`FR-010`, `AC-4.1`..`AC-6.2`, `NFR-002`, `NFR-004`)

- `apps/web/src/features/duel/store.ts`:
  - Zustand store managing worker lifecycle, loading progress (WASM/CDB/scripts), `DuelBoardState`, active `DuelPrompt`, `SoloMode` (`'goldfish' | 'dummy'`), `DuelLogEntry[]`, and `lastAnnouncement`.
- `apps/web/src/features/duel/DuelPage.tsx` (lazy-loaded on `/duel`):
  - Deck selector (from Dexie `decks`), `Goldfish` vs `Dummy Opponent` toggle, Start/Reset duel controls, LP & Phase HUD (with legal phase buttons `BP` / `MP2` / `EP`), and AGPL-3.0 engine attribution link.
  - Reuses M4 `apps/web/src/features/sandbox/components/` (`BoardGrid`, `BoardZoneSlot`, `BoardCard`, `PileInspectorDialog`) adapted to render engine-controlled player + opponent zones.
  - Prompt UI components (`IdleActionMenu`, `ChainPromptDialog`, `CardSelectDialog`, `ZoneSelectOverlay`, `PositionChoiceDialog`, `YesNoPromptDialog`, `DuelLogDrawer`) with full keyboard navigation and `aria-live="polite"` announcer.
- `apps/web/src/App.tsx`, `apps/web/src/components/AppShell.tsx`, `apps/web/src/features/deck-editor/DeckEditorPage.tsx`:
  - Register lazy `/duel` route, add `Duel` link to navbar, and add a "Solo Duel (Engine)" button in `/deck` that navigates to `/duel?deckId=<id>`.
- `apps/web/vite.config.ts` & `apps/web/public/_headers`:
  - Add `'wasm-unsafe-eval'` to `script-src` and Workbox runtime caching for `.wasm` and script bundles.

## Affected modules

| Path                                                         | Role                                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `packages/engine/wasm/*`                                     | Emscripten `Dockerfile`, `build.sh`, and `bridge.cpp` for `edo9300/ygopro-core` |
| `.github/workflows/build-wasm.yml`                           | Reproducible CI build for `ocgcore.wasm` + glue                                 |
| `packages/deck-core/src/manifest.ts`                         | Optional `cdbUrl`, `scriptsCoreUrl`, `scriptsBaseUrl` on `CardManifest`         |
| `packages/card-data/src/publish/*` & `sync-cards.yml`        | Publish `cards.cdb`, core Lua bundle, and per-card `c<id>.lua` to R2            |
| `packages/engine/src/protocol/*`                             | Pure TS binary reader/writer, `MSG_*` parser, and player response encoder       |
| `packages/engine/src/state/*`                                | Pure `DuelBoardState` reducer, duel log, and `aria-live` text formatter         |
| `packages/engine/src/worker/*`                               | Lazy asset fetcher/cache, Emscripten FS mounter, Web Worker, Goldfish/Dummy     |
| `packages/engine/src/index.ts`                               | Export `DuelEngineClient`, protocol types, and state types                      |
| `apps/web/vite.config.ts` & `public/_headers`                | CSP `'wasm-unsafe-eval'` and Workbox `.wasm`/scripts caching                    |
| `apps/web/src/features/duel/*`                               | Zustand store, `DuelPage`, prompt dialogs, duel log, and AGPL-3.0 notice        |
| `apps/web/src/App.tsx`, `AppShell.tsx`, `DeckEditorPage.tsx` | Lazy `/duel` route, navbar link, and launch button from `/deck`                 |
| `apps/web/e2e/duel.spec.ts`                                  | Playwright + `@axe-core/playwright` E2E suite for M5                            |

## Data models and types

```ts
export type SoloMode = 'goldfish' | 'dummy';

export type EnginePrompt =
  | { kind: 'idle'; player: number; actions: IdleActionChoices }
  | { kind: 'battle'; player: number; actions: BattleActionChoices }
  | { kind: 'chain'; player: number; chains: ChainCandidate[]; forced: boolean }
  | {
      kind: 'select_card';
      player: number;
      min: number;
      max: number;
      cancelable: boolean;
      candidates: CardCandidate[];
    }
  | {
      kind: 'select_tribute';
      player: number;
      min: number;
      max: number;
      cancelable: boolean;
      candidates: TributeCandidate[];
    }
  | { kind: 'select_place'; player: number; count: number; fieldMask: number }
  | { kind: 'select_position'; player: number; cardId: number; positionsMask: number }
  | { kind: 'select_yesno'; player: number; descriptionId: number }
  | { kind: 'select_effectyn'; player: number; cardId: number; descriptionId: number }
  | { kind: 'select_option'; player: number; options: number[] }
  | {
      kind: 'select_sum';
      player: number;
      targetSum: number;
      mustSelect: CardCandidate[];
      candidates: CardCandidate[];
    }
  | {
      kind: 'select_unselect_card';
      player: number;
      finishable: boolean;
      cancelable: boolean;
      selectable: CardCandidate[];
      unselectable: CardCandidate[];
    };

export interface DuelBoardState {
  turn: number;
  turnPlayer: 0 | 1;
  phase: 'DP' | 'SP' | 'MP1' | 'BP' | 'MP2' | 'EP';
  lp: [number, number];
  players: [PlayerBoardZones, PlayerBoardZones];
  chain: ChainLinkState[];
  winner?: { player: 0 | 1 | 2; reason: number };
}
```

## Test plan

| Acceptance / NFR    | Automated verification                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`            | CI/Docker build script produces `ocgcore.wasm` + `ocgcore.mjs`; worker smoke test verifies boot without main-thread blocking                    |
| `AC-1.2`            | `packages/card-data` unit tests verify `CardManifest` engine fields and dry-run bundle generation for `cdb` + Lua scripts                       |
| `AC-2.1`            | Unit tests for `assets.ts` verifying lazy per-deck fetch, on-demand fallback, and Cache Storage/IndexedDB hit on offline reload                 |
| `AC-2.2`, `NFR-001` | Unit tests in `packages/engine/src/protocol/` & `state/` verifying `MSG_*` parsing, response encoding, and ≥ 90% line coverage                  |
| `AC-3.1`, `AC-3.2`  | Worker integration tests running real `ocgcore.wasm` duels (summon, spell activation, chain, phase change, LP damage) in Goldfish & Dummy modes |
| `AC-4.1`, `AC-5.1`  | Component tests for prompt dialogs + Playwright E2E verifying keyboard-only solo duel and `aria-live="polite"` announcements                    |
| `AC-5.2`, `NFR-004` | `@axe-core/playwright` check on `/duel` board and prompt states reporting `0` violations                                                        |
| `AC-6.1`, `NFR-002` | `pnpm build` bundle size check (initial JS ≤ 200 KB gzip) and header assertions for `'wasm-unsafe-eval'` without `'unsafe-eval'`                |
| `AC-6.2`            | E2E / component assertion confirming AGPL-3.0 notices and source links on `/duel` and footer                                                    |

## Risks and mitigations

| Risk                                                            | Mitigation                                                                                                       |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Emscripten build drifts or breaks on upstream `ygopro-core`     | Pin exact upstream commit SHA and Emscripten SDK tag; cache compiled artifacts in CI                             |
| Large `ocgcore.wasm` (~1.5 MB gzip) slows first `/duel` visit   | Lazy-load only on `/duel`, show clear progress indicator, and persist in Workbox/Cache Storage for instant reuse |
| Missing `c<id>.lua` when a card spawns or copies another card   | Implement on-demand script fetch callback in the worker before returning control to `ocgcore`                    |
| Complex `ocgcore` binary protocol edge cases (`MSG_SELECT_SUM`) | Build exhaustive fixture buffers from real duels and enforce strict bounds checking in `BinaryReader`            |
| CSP `'wasm-unsafe-eval'` misunderstood as `'unsafe-eval'`       | Document distinction in [ADR 0012](../../adr/0012-ocgcore-wasm-and-script-delivery.md) and assert in tests       |

## Rollout

1. Build & verify `ocgcore-wasm` Emscripten pipeline and C bridge (`T-001`).
2. Extend `CardManifest` and `packages/card-data` pipeline for `cards.cdb` and Lua scripts (`T-002`).
3. Implement pure TypeScript protocol parser/encoder and duel state reducer with ≥ 90% coverage (`T-003`, `T-004`).
4. Implement lazy asset cache, Web Worker runtime, and Goldfish/Dummy controller (`T-005`, `T-006`).
5. Update CSP, Workbox caching, and AGPL-3.0 notices (`T-007`).
6. Build `/duel` store, prompt dialogs, `DuelPage`, and navigation wiring (`T-008`–`T-011`).
7. Add Playwright E2E + `@axe-core/playwright` suite (`T-012`), run `pnpm check`, `pnpm build`, and `pnpm e2e`, then mark Spec 009 `Implemented`.

## ADRs

- [ADR 0007: AGPL-3.0 license](../../adr/0007-agpl-3-license.md)
- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
- [ADR 0011: Sandbox board rendering](../../adr/0011-sandbox-board-rendering.md)
- [ADR 0012: ocgcore-wasm build, script delivery, `/duel` route, and CSP](../../adr/0012-ocgcore-wasm-and-script-delivery.md)
