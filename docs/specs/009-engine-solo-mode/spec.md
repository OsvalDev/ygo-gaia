# Spec 009: Engine solo mode

- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-12-02
- **Milestone:** M5 (preceded by the M2 `ocgcore-wasm` technical spike)

## Summary

A rules-enforced solo duel mode hosted on a lazy-loaded `/duel` route in `apps/web`, powered by a reproducible Emscripten WebAssembly build of Project Ignis `ocgcore` (`edo9300/ygopro-core`) and community Lua `CardScripts` running inside a dedicated Web Worker. Players can test real card interactions, chains, timing windows, summoning restrictions, and Battle Phase combat in **Goldfish** or **Dummy Opponent** mode using the same accessible board geometry as the M4 Sandbox.

## Motivation

The M4 Sandbox ([Spec 008](../008-sandbox-board/spec.md)) lets players goldfish combos manually without rules, but deck builders also need to verify real Yu-Gi-Oh! legality: whether effects miss timing, how chains resolve, which tributes or Xyz/Synchro/Link materials are valid, and how interactions behave under official Master Rules—all client-side and offline-capable without a game server.

## Non-goals

- Intelligent AI opponent decision-making (that is [Spec 010](../010-ai-opponent/spec.md) / M6).
- Two-player networked PvP or matchmaking servers.
- Custom card authoring or in-browser Lua script editing.
- GPU/Canvas shader or particle effects (reuses DOM/CSS + React per [ADR 0011](../../adr/0011-sandbox-board-rendering.md)).

## User stories

- **US-1:** As a player, I want to launch a rules-enforced solo duel on `/duel` with any saved deck (from the navbar or directly from `/deck`) without slowing down initial app load.
- **US-2:** As a player, I want the engine to enforce legal summons, activations, chains, timing windows, phase transitions, and LP damage so I can test real interactions.
- **US-3:** As a player, I want to choose between **Goldfish** mode (passive opponent) and **Dummy Opponent** mode (opponent has a basic board/deck and passes) so I can test both pure combo lines and targeting/battle interactions.
- **US-4:** As a player, I want `ocgcore.wasm`, `cards.cdb`, and only the Lua scripts my deck needs to load lazily and be cached locally so subsequent duels start fast and work offline.
- **US-5:** As a keyboard or screen-reader user, I want every duel prompt (idle actions, chains, card/target/zone/position choices) to be operable by keyboard alone and announced clearly via `aria-live`.
- **US-6:** As an open-source user or maintainer, I want clear AGPL-3.0 notices and links to the corresponding source code for `ygo-gaia`, `ocgcore`, the WASM build scripts, and `CardScripts`.

## Acceptance criteria

- **AC-1.1:** Given the reproducible Emscripten build pipeline in `packages/engine/wasm/`, when building from the pinned `edo9300/ygopro-core` revision, then it outputs `ocgcore.wasm` and an ES6 module glue that boots cleanly inside a dedicated Web Worker without blocking the main UI thread.
- **AC-1.2:** Given the `packages/card-data` sync pipeline, when publishing a catalog release to R2, then it also publishes versioned `cards.<version>.cdb`, a core Lua scripts bundle (`constant.lua`, `utility.lua`, `proc_*.lua`), and per-card Lua scripts (`scripts/<version>/c<id>.lua`) with manifest metadata.
- **AC-2.1:** Given a player opening `/duel` with an active deck, when initializing the engine worker, then it lazily fetches `ocgcore.wasm`, `cards.cdb`, core scripts, and only the `c<id>.lua` scripts needed by the deck (plus on-demand scripts for referenced/spawned cards), caching them in Cache Storage / IndexedDB for offline reload.
- **AC-2.2:** Given raw `ocgcore` binary message buffers, when parsed and encoded in `packages/engine/src/protocol/`, then every supported `MSG_*` event and player response is strongly typed with zero `any` usage.
- **AC-3.1:** Given an active solo duel, when performing Normal/Special Summons, activating Spells/Traps/effects, building and resolving chains, advancing phases (`DP`, `SP`, `MP1`, `BP`, `MP2`, `EP`), or attacking, then `ocgcore` enforces legal moves, timing, costs, and Life Point updates.
- **AC-3.2:** Given the solo mode selector on `/duel`, when switching between **Goldfish** (passive opponent) and **Dummy Opponent** (opponent holds a basic deck/monsters and passes all prompts), then both modes run end-to-end without manual opponent control.
- **AC-4.1:** Given `/duel` (reachable from `AppShell` navbar and `/deck`), when the engine prompts for input, then the UI reuses M4 board geometry/components and presents accessible controls for idle actions, chain confirmation, card/target/tribute/material selection, zone placement, position choice, and yes/no prompts alongside a chronological duel log.
- **AC-5.1:** Given a keyboard-only or screen-reader user on `/duel`, when playing through turns, chains, and selections, then every action is completable without a pointer and key duel events (draws, summons, activations, chain links, phase/turn changes, LP changes) are announced politely via `aria-live="polite"`.
- **AC-5.2:** Given the `/duel` UI, when running `@axe-core/playwright` across board and prompt states, then there are `0` WCAG 2.2 AA accessibility violations.
- **AC-6.1:** Given `apps/web` production build and headers, when inspecting `apps/web/public/_headers` and `dist/_headers`, then `script-src` includes `'wasm-unsafe-eval'` (never `'unsafe-eval'`) and the initial JS bundle remains ≤ 200 KB gzip.
- **AC-6.2:** Given `/duel` and the app footer/`LEGAL.md`, when inspecting licensing info, then AGPL-3.0 notices and links to corresponding source (`ygo-gaia`, `ocgcore`, WASM build scripts, `CardScripts`) are present and accurate.

## Functional requirements

- **FR-001:** Reproducible Emscripten build in `packages/engine/wasm/` compiling a pinned `edo9300/ygopro-core` revision + C/WASM bridge (`create_duel`, `start_duel`, `process`, `set_responsei`, `set_responseb`, `query_field_card`, `get_message`) into `ocgcore.wasm` + ES6 JS glue.
- **FR-002:** Extend `CardManifest` (`packages/deck-core/src/manifest.ts`) and `packages/card-data` (`sync-cards.yml`) to generate, validate, and publish `cards.<version>.cdb`, core Lua scripts bundle (`scripts/core.<scriptsVersion>.json`), and per-card `c<id>.lua` scripts (`scripts/<scriptsVersion>/c<id>.lua`) to R2 using independent script versioning (`scriptsVersion` derived from `cardScriptsSha` / core scripts hash) and concurrent R2 uploads.
- **FR-003:** Pure TypeScript binary reader/writer and typed `ocgcore` protocol parser/encoder in `packages/engine/src/protocol/` covering core duel lifecycle, board updates (`MSG_DRAW`, `MSG_MOVE`, `MSG_POS_CHANGE`, `MSG_SET`, `MSG_SUMMONING`, `MSG_SPSUMMONING`, `MSG_CHAINING`, `MSG_CHAIN_SOLVING`, `MSG_DAMAGE`, `MSG_RECOVER`, `MSG_PAY_LPCOST`, `MSG_LPUPDATE`, `MSG_NEW_TURN`, `MSG_NEW_PHASE`, `MSG_WIN`, etc.) and player selection prompts (`MSG_SELECT_IDLECMD`, `MSG_SELECT_BATTLECMD`, `MSG_SELECT_CHAIN`, `MSG_SELECT_CARD`, `MSG_SELECT_TRIBUTE`, `MSG_SELECT_PLACE`, `MSG_SELECT_DISFIELD`, `MSG_SELECT_POSITION`, `MSG_SELECT_OPTION`, `MSG_SELECT_YESNO`, `MSG_SELECT_EFFECTYN`, `MSG_SELECT_SUM`, `MSG_SELECT_UNSELECT_CARD`, `MSG_SORT_CARD`, `MSG_SORT_CHAIN`, `MSG_SELECT_COUNTER`, `MSG_ANNOUNCE_RACE`, `MSG_ANNOUNCE_ATTRIB`, `MSG_ANNOUNCE_NUMBER`, `MSG_ANNOUNCE_CARD`). See [`packages/engine/README.md`](../../../packages/engine/README.md) for the full `edo9300/ygopro-core` v11 wire matrix and coverage status.
- **FR-004:** Pure duel state projection and accessible announcement formatter in `packages/engine/src/state/` mapping engine events into an immutable UI board model compatible with M4 zone semantics (`mmz`, `stz`, `emz`, `field`, `gy`, `banished`, `mainDeck`, `extraDeck`, `hand` for player & opponent) plus a structured duel log.
- **FR-005:** Dedicated ES module Web Worker (`packages/engine/src/worker/`) that loads `ocgcore.wasm`, registers deck cards and all `card.isToken` catalog entries in memory via `_ygo_register_card`, resolves `card.alias` to base `c<alias>.lua` scripts, mounts fetched Lua scripts into Emscripten's virtual FS, caches assets in Cache Storage / IndexedDB, queries dynamic `MZONE` stats (`OCG_DuelQueryLocation` → `field_stats`), and runs an automatic pass controller for Goldfish/Dummy Opponent modes (`player === 1`) as well as empty non-forced `SELECT_CHAIN` windows for `player === 0`.
- **FR-006:** Typed client bridge (`DuelEngineClient`) in `packages/engine` exposing async `init`, `step`, `respond`, `queryZone`, and `dispose` over `EngineWorkerRequest` / `EngineWorkerResponse`.
- **FR-007:** Lazy-loaded `/duel` route (`apps/web/src/features/duel/`) wired in `apps/web/src/App.tsx`, linked in `apps/web/src/components/AppShell.tsx`, and launchable from `DeckEditorPage.tsx` (`/deck`) with the selected deck.
- **FR-008:** Accessible `/duel` UI following M4 board geometry (`DuelBoardView` with direct-on-board `idle`, `battle`, and `select_place` actions plus live in-duel Level/Rank/ATK/DEF, `CardPreviewSidebar`, and native `<dialog>` modal overlays in `DuelPromptPanel` for chains, selections, sorting, counters, and announcements), alongside a duel log drawer, Goldfish/Dummy mode selector, and phase/LP HUD.
- **FR-009:** Full keyboard operability across all board zones and engine prompt dialogs, with focus management and `aria-live="polite"` announcements.
- **FR-010:** CSP update adding `'wasm-unsafe-eval'` in `apps/web/vite.config.ts` (`cloudflareHeadersPlugin`) and `apps/web/public/_headers`, Workbox runtime caching for `.wasm` and script assets, and visible AGPL-3.0 source-offer notices.

## Non-functional requirements

- **NFR-001:** Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess`, zero `any`); ≥ 90% line coverage across pure protocol and duel-state modules in `packages/engine`.
- **NFR-002:** Initial JS bundle in `apps/web` stays ≤ 200 KB gzip (`pnpm build` verified); `ocgcore.wasm` and `packages/engine` load only when navigating to `/duel`.
- **NFR-003:** Worker isolation keeps main-thread interaction latency within INP < 200 ms on mid-range mobile profiles; cached assets enable offline `/duel` execution after initial load.
- **NFR-004:** WCAG 2.2 AA compliance (`0` `@axe-core/playwright` violations) and full AGPL-3.0 compliance per [ADR 0007](../../adr/0007-agpl-3-license.md).

## ADRs

- [ADR 0007: AGPL-3.0 license](../../adr/0007-agpl-3-license.md)
- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
- [ADR 0011: Sandbox board rendering](../../adr/0011-sandbox-board-rendering.md)
- [ADR 0012: ocgcore-wasm build, script delivery, `/duel` route, and CSP](../../adr/0012-ocgcore-wasm-and-script-delivery.md)
