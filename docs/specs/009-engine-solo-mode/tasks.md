# Tasks 009: Engine solo mode

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-12-01

| ID    | Task                                                                                                                                                                          | Covers                          | Estimate | Status |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------- | ------ |
| T-001 | Create reproducible Emscripten `Dockerfile`/`build.sh`, C/WASM bridge (`bridge.cpp`), and CI build workflow for pinned `edo9300/ygopro-core`                                  | FR-001, AC-1.1                  | L        | [ ]    |
| T-002 | Extend `CardManifest` (`packages/deck-core`) & `packages/card-data` (`sync-cards.yml`) to publish `cards.cdb`, core Lua bundle, and `c<id>.lua` scripts                       | FR-002, AC-1.2                  | M        | [ ]    |
| T-003 | Implement pure TS `BinaryReader`/`BinaryWriter`, `ocgcore` `MSG_*` parser, and response encoder in `packages/engine/src/protocol/` + ≥ 90% tests                              | FR-003, AC-2.2, NFR-001         | L        | [ ]    |
| T-004 | Implement pure `DuelBoardState` reducer, duel log builder, and `aria-live` announcement formatter in `packages/engine/src/state/` + unit tests                                | FR-004, AC-5.1, NFR-001         | M        | [ ]    |
| T-005 | Implement lazy `ocgcore.wasm`/`cards.cdb`/Lua script fetcher with Cache Storage/IndexedDB caching and Emscripten FS mounter in `packages/engine/src/worker/assets.ts` + tests | FR-005, AC-2.1, NFR-003         | M        | [ ]    |
| T-006 | Implement dedicated `duel.worker.ts`, Goldfish & Dummy Opponent auto-pass controller, and `DuelEngineClient` in `packages/engine` + integration tests                         | FR-005, FR-006, AC-3.1, AC-3.2  | L        | [ ]    |
| T-007 | Update CSP (`'wasm-unsafe-eval'`) in `apps/web/vite.config.ts` & `apps/web/public/_headers`, Workbox `.wasm`/scripts caching, and AGPL-3.0 notices                            | FR-010, AC-6.1, AC-6.2, NFR-004 | S        | [ ]    |
| T-008 | Build Zustand duel store (`apps/web/src/features/duel/store.ts`) wiring `DuelEngineClient`, board state, prompt queue, duel log, and `aria-live` + tests                      | FR-007, FR-009, AC-4.1, AC-5.1  | M        | [ ]    |
| T-009 | Build accessible duel prompt components (`IdleActionMenu`, `ChainPromptDialog`, `CardSelectDialog`, `ZoneSelectOverlay`, `PositionChoiceDialog`, `DuelLogDrawer`) + tests     | FR-008, FR-009, AC-4.1, AC-5.1  | L        | [ ]    |
| T-010 | Build lazy-loaded `DuelPage` (`/duel`) reusing M4 board components (`features/sandbox/components/*`), deck selector, Goldfish/Dummy toggle, and LP/Phase HUD                  | FR-007, FR-008, AC-3.2, AC-4.1  | M        | [ ]    |
| T-011 | Wire lazy `/duel` route in `App.tsx`, navbar link in `AppShell.tsx`, and launch button in `DeckEditorPage.tsx`; verify initial JS ≤ 200 KB gzip                               | FR-007, AC-6.1, NFR-002         | S        | [ ]    |
| T-012 | Add Playwright E2E + `@axe-core/playwright` suite (`apps/web/e2e/duel.spec.ts`) covering rules-enforced duel, chains/phases, offline reload, and `0` axe violations           | AC-3.1..AC-6.2, NFR-004         | M        | [ ]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
