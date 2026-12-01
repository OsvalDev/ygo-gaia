# Spec 008: Sandbox board

- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-12-01
- **Milestone:** M4

## Summary

A manual, rules-free Sandbox board (similar to DuelingBook) integrated as a lazy-loaded tab inside `/deck` where players can goldfish combos by moving cards freely between zones, managing positions, counters, notes, Xyz materials, tokens, manual duel utilities, and saved board snapshots/replays.

## Motivation

After building a deck (M2) and testing opening hands and probabilities (M3), players need a fast, zero-friction tabletop to play out test hands and multi-card combos manually—without waiting for full rules enforcement (M5).

## Non-goals

- Rules enforcement, legality checks, chain resolution, or card script execution (that is [Spec 009](../009-engine-solo-mode/spec.md) / M5).
- Two-player networked multiplayer or AI opponent logic ([Spec 010](../010-ai-opponent/spec.md) / M6).
- GPU/Canvas shader or particle effects (see [ADR 0011](../../adr/0011-sandbox-board-rendering.md)).

## User stories

- **US-1:** As a player, I want to load my active deck into a standard Yu-Gi-Oh! board inside `/deck` and draw 5 or 6 cards to goldfish combos.
- **US-2:** As a player, I want to move cards freely between zones, switch `ATK`/`DEF` position, flip cards face-up/face-down, add counters, and attach notes without rules blocking me.
- **US-3:** As a player, I want to attach/detach Xyz materials and create/remove tokens in Monster Zones.
- **US-4:** As a player, I want manual duel utilities (Life Points counter, coin flip, 6-sided die, turn/phase tracker) alongside the board.
- **US-5:** As a player, I want to undo/redo mistakes, reset the board, and save/load/replay board states locally.
- **US-6:** As a keyboard or screen-reader user, I want to operate the entire Sandbox board without a pointer and hear clear status announcements.

## Acceptance criteria

- **AC-1.1:** Given an active deck, when the Sandbox tab is initialized or reset, then the board contains all standard zones (5 Main Monster Zones, 5 Spell/Trap Zones, 2 Extra Monster Zones, Field Zone, Graveyard, Banished, Main Deck, Extra Deck, Hand) and loads Main Deck and Extra Deck cards into their respective piles.
- **AC-1.2:** Given a Main Deck and seeded PRNG (`mulberry32`), when shuffling or drawing 1, 5 (Going 1st), or 6 (Going 2nd) cards, then draws are deterministic for the same seed and move cards without replacement from Main Deck to Hand.
- **AC-2.1:** Given any card on the board, when moved to another zone (via drag-and-drop or keyboard two-step selection/action menu), then it leaves the source zone cleanly and updates position/orientation defaults sensibly while allowing any manual override.
- **AC-2.2:** Given a card on the field, when rotated (`attack` ↔ `defense`), flipped (`face-up` ↔ `face-down`), assigned counters, or edited with a note, then those states update immediately and are preserved across undo/redo.
- **AC-3.1:** Given a monster on the field, when attaching one or more cards as Xyz materials, then the materials are stacked under that monster and can be detached individually to Graveyard, Banished, Hand, or Deck.
- **AC-3.2:** Given an open Monster Zone (MMZ or EMZ), when creating a token (preset or custom name/ATK/DEF/level), then the token appears in that zone; when a token is removed from the field (or sent to any non-field zone), it is deleted rather than placed into Graveyard, Hand, or Deck.
- **AC-4.1:** Given the manual duel utilities bar, when adjusting Life Points (quick deltas `±100`, `±500`, `±1000`, halve, custom value, reset to `8000`), flipping a coin, rolling a d6, or advancing turn/phase (`DP`, `SP`, `MP1`, `BP`, `MP2`, `EP`), then the state updates immediately with deterministic seeded RNG support in tests.
- **AC-5.1:** Given any sequence of board actions, when triggering Undo (`Ctrl/Cmd+Z`) or Redo (`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y`), then the board state (including zones, card states, Xyz materials, tokens, and utilities) steps backward/forward accurately.
- **AC-5.2:** Given a board state or recorded action log, when saving a snapshot or replay to IndexedDB (Dexie `version(4)`) and reloading the page, then the saved snapshot/replay persists and can be loaded, stepped forward/backward, played/paused, and exported/imported as validated JSON.
- **AC-6.1:** Given a keyboard-only user, when selecting a card and choosing a destination zone or action (plus shortcuts `R` rotate, `F` flip, `D` draw 1, `Escape` cancel, `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z`/`Ctrl/Cmd+Y` redo, disabled inside editable inputs), then every Sandbox action is completable without a pointer.
- **AC-6.2:** Given the Sandbox UI, when running `@axe-core/playwright` and `aria-live` assertions, then there are `0` accessibility violations and moves/draws/flips/rotations/coin/die/LP changes are announced politely.

## Functional requirements

- **FR-001:** Pure Sandbox domain model in `packages/deck-core/src/sandbox/` representing all zones (`mmz` 0–4, `stz` 0–4, `emz` 0–1, `field`, `gy`, `banished`, `mainDeck`, `extraDeck`, `hand`), `BoardCardInstance` (unique `instanceId`, `cardId`, `position`, `orientation`, `counters`, `note`, `xyzMaterials`, `isToken`, optional `tokenSpec`), and `DuelUtilities` (`lp`, `turn`, `phase`, `lastCoin`, `lastDie`).
- **FR-002:** Pure, immutable state transitions in `packages/deck-core/src/sandbox/` for: `createSandboxState`, `shuffleMainDeck`, `drawFromMainDeck`, `millTopCard`, `moveCard`, `setCardPosition`, `toggleCardOrientation`, `adjustCardCounter`, `setCardNote`, `attachXyzMaterial`, `detachXyzMaterial`, `spawnToken`, `removeToken`, `updateLp`, `flipCoin`, `rollDie`, `setPhase`, `nextTurn`, and `resetSandbox`.
- **FR-003:** Undo/redo integration reusing `packages/deck-core/src/history.ts` and action-log replay reducer (`applySandboxAction`, `stepReplayForward`, `stepReplayBackward`) for deterministic replay playback.
- **FR-004:** Rendering via DOM/CSS + React + `@dnd-kit` ([ADR 0011](../../adr/0011-sandbox-board-rendering.md)), integrated as a lazy-loaded `Sandbox` tab inside `DeckEditorPage.tsx` (`/deck`) for both desktop and mobile.
- **FR-005:** Pile inspector modal (Radix Dialog) for `mainDeck`, `extraDeck`, `gy`, and `banished` supporting search/filter by name and moving any card directly to Hand, Monster/Spell-Trap/Field zones, GY, Banished, or top/bottom of Deck.
- **FR-006:** Xyz material popover/controls to attach cards from field/hand/piles onto a monster and detach materials to GY, Banished, Hand, or Deck.
- **FR-007:** Token creator dialog with quick presets and custom fields (name, ATK, DEF, level, optional attribute/type) placing tokens in open Monster Zones and deleting them on removal.
- **FR-008:** Manual duel utilities bar with LP controls (`8000` default, `±100`, `±500`, `±1000`, `÷2`, custom input, reset), coin flip, d6 roll, turn counter, and phase selector (`DP`, `SP`, `MP1`, `BP`, `MP2`, `EP`).
- **FR-009:** Snapshot & replay persistence in IndexedDB via Dexie `version(4)` (`sandboxRecords` table keyed by `id`, indexed by `deckId, kind, updatedAt`), plus size-limited, schema-validated JSON export/import.
- **FR-010:** Full keyboard operability: two-step "Select card → pick target zone/action" mode, per-card accessible action menu, non-input global shortcuts (`R`, `F`, `D`, `Escape`, Undo/Redo), and `aria-live="polite"` status announcer.

## Non-functional requirements

- **NFR-001:** `packages/deck-core` maintains ≥ 90% line coverage across all new Sandbox modules, including `fast-check` property tests for card-conservation invariants (non-token cards are never duplicated or lost across moves/attach/detach/undo/redo).
- **NFR-002:** Lazy-loading `SandboxPanel` keeps `apps/web` initial JS bundle ≤ 200 KB gzip (`pnpm build` check passes) and interaction latency within INP < 200 ms.
- **NFR-003:** WCAG 2.2 AA compliance (`0` `@axe-core/playwright` violations) and strict untrusted-JSON validation + byte-size cap (`MAX_SANDBOX_IMPORT_BYTES`) on imported snapshots/replays.
