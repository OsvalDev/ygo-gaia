# Plan 004: Deck editor

- **Spec:** [spec.md](spec.md)
- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-11-30
- **Last updated:** 2026-12-22

## Technical approach

Build an offline-first, keyboard-operable deck editor inside `apps/web` backed by pure domain mutations and undo/redo history in `packages/deck-core`, Dexie v2 IndexedDB persistence, Zustand client state, `@dnd-kit` drag-and-drop (verified compatible with React 19 in ADR 0009), and responsive Radix UI + Tailwind v4 components.

### Pure domain model & history (`FR-001`, `FR-002`, `FR-003`, `FR-004`, `NFR-003`)

- `packages/deck-core/src/deck.ts`:
  - Define `Deck`, `DeckZone` (`'main' | 'extra' | 'side'`), `DeckFormat` (`'tcg' | 'ocg'`), `DeckCounts`, `DeckTypeBreakdown`, and `DeckMutationError` (`'token-not-allowed' | 'card-not-found-in-zone' | 'invalid-index'`).
  - `resolveDefaultZone(card)`: routes `'fusion' | 'synchro' | 'xyz' | 'link' | 'pendulum-fusion' | 'pendulum-synchro' | 'pendulum-xyz'` (using `isExtraDeckFrame`) to `'extra'`, and all other non-token cards (including Pendulum Main Deck monsters) to `'main'`.
  - Pure immutable operations returning `Result<Deck, DeckMutationError>`:
    - `addCardToDeck(deck, card, targetZone?)`: rejects `card.isToken` (`AC-6.1`), routes automatically when `targetZone` is omitted (`AC-2.1`), appends to the target zone (`AC-2.2`).
    - `removeCardFromDeck(deck, zone, index)`: removes a single copy by index.
    - `moveCardBetweenZones(deck, fromZone, fromIndex, toZone, toIndex?)`: moves an existing copy between Main/Extra/Side (for example, moving cards to or from Side).
    - `reorderZone(deck, zone, fromIndex, toIndex)` and `sortZone(deck, zone, cardIndex, sortBy)`: supports manual reordering and sorting by type, name, or level (`FR-004`).
    - `computeDeckCounts(deck, cardIndex)`: returns Main/Extra/Side counts plus a per-type breakdown (Monster, Spell, Trap, and unknown passcodes) (`AC-5.1`).
- `packages/deck-core/src/history.ts`:
  - Pure `UndoHistory<T>` (`createHistory`, `pushHistory`, `undoHistory`, `redoHistory`, `canUndo`, `canRedo`) capped at 50+ steps (`maxSteps = 100`, guaranteeing ≥ 50 steps per `FR-002`).

### IndexedDB persistence, backup/restore & demo decks (`FR-005`, `FR-006`, `FR-009`, `AC-4.1`..`AC-4.3`, `AC-7.1`)

- `apps/web/src/lib/db.ts`:
  - Upgrade `YgoGaiaDb` from `version(1)` to `version(2)` adding `decks: 'id, name, format, updatedAt'`.
  - Update `resetLocalCatalogDb()` so resetting the card catalog clears only `cards` and `meta` inside a transaction (`database.cards.clear()` + `database.meta.clear()`) instead of calling `Dexie.delete(database.name)`, preserving user decks across catalog resets.
- `apps/web/src/features/deck-editor/storage.ts`:
  - Load/save/delete `Deck` records in Dexie with `< 500 ms` restore on reload (`AC-4.1`), debounced/immediate writes on edit, and explicit handling of `QuotaExceededError` or restricted private-browsing storage (non-blocking accessible alert + fallback in-memory state).
  - Full JSON backup/restore (`exportDecksBackup`, `parseDecksBackup`) validated via strict runtime schema checks (`FR-006`, `AC-4.3`), merging or restoring decks cleanly in a fresh browser state.
  - Ship 2 preloaded demo decks in `apps/web/src/features/deck-editor/demoDecks.ts` (using passcodes present in the catalog/fixtures) offered for one-click loading when a visitor has no saved decks (`FR-009`, `AC-7.1`).

### Drag-and-drop, keyboard controls & shortcuts (`FR-002`, `NFR-002`, `AC-1.1`, `AC-3.1`)

- Use `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities`:
  - Configure `PointerSensor` with `activationConstraint: { distance: 6 }` so normal clicks and right-clicks work cleanly (`UX notes`), alongside `KeyboardSensor` (`sortableKeyboardCoordinates`).
  - Provide full non-drag keyboard alternatives for every operation (`WCAG 2.5.7`): focusable card actions/context buttons to add (`Enter`/`+`), remove (`Delete`/`Backspace`), move to Main/Extra/Side, and move left/right within a zone.
  - Announce all zone additions, removals, moves, reorders, and Token rejections via an `aria-live="polite"` region (`AC-3.1`, `AC-6.1`).
- Power-user shortcuts (`FR-002`):
  - Right-click (`onContextMenu` with `preventDefault()`) on a search result adds a copy to its default zone; right-click on a deck card removes that copy.
  - `/` focuses the card search input when focus is not already inside an editable field.
  - `Ctrl+Z` / `Cmd+Z` triggers undo; `Ctrl+Y` / `Cmd+Shift+Z` triggers redo.

### Responsive UI, deck management & M2 exit spike (`FR-007`, `FR-008`, `NFR-001`)

- `apps/web/src/features/deck-editor/`:
  - Integrate with `card-search` (via public exports) so desktop (`lg:` and up) displays search results beside the Main/Extra/Side deck zones, and mobile uses `@radix-ui/react-tabs` (`Search` / `Deck` tabs) (`FR-008`).
  - Deck selector/management bar: create, rename, duplicate, delete (confirmation dialog via `@radix-ui/react-dialog` + undo toast per `AC-4.2`), format selector (`TCG`/`OCG`), sort controls, backup export/restore, and inline validation summary/card markers from Spec 005 (`FR-007`).
  - Lazy-load `/deck` in `apps/web/src/App.tsx` and add navigation link in `AppShell.tsx` so initial entry JS remains ≤ 200 KB gzip.
- Close M2 with the 1-day `ocgcore-wasm` technical spike in `packages/engine` per `docs/product/roadmap.md` to de-risk M5 early.

## Affected modules

| Path                                             | Role                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------- |
| `packages/deck-core/src/deck.ts`                 | Pure `Deck` types, zone routing, immutable mutations, sorting, counts     |
| `packages/deck-core/src/history.ts`              | Pure `UndoHistory<T>` stack (≥ 50 steps)                                  |
| `packages/deck-core/src/index.ts`                | Re-export deck and history primitives                                     |
| `apps/web/package.json`                          | Add `@radix-ui/react-tabs` (with `@dnd-kit/*` already verified/installed) |
| `apps/web/src/lib/db.ts`                         | Dexie `version(2)` with `decks` table and safe catalog-only reset         |
| `apps/web/src/features/deck-editor/storage.ts`   | IndexedDB persistence, quota error handling, JSON backup/restore          |
| `apps/web/src/features/deck-editor/demoDecks.ts` | 1–2 preloaded demo decks for empty state onboarding                       |
| `apps/web/src/features/deck-editor/store.ts`     | Zustand deck editor store (active deck, history, deck list, live status)  |
| `apps/web/src/features/deck-editor/components/`  | Zone grids (`Main`/`Extra`/`Side`), deck manager, shortcuts, mobile tabs  |
| `apps/web/src/features/deck-editor/index.ts`     | Public feature barrel export                                              |
| `apps/web/src/App.tsx`                           | Lazy-loaded `/deck` route                                                 |
| `apps/web/src/components/AppShell.tsx`           | Navigation link to `/deck`                                                |
| `apps/web/e2e/deck-editor.spec.ts`               | Playwright + `@axe-core/playwright` E2E suite for deck editing            |
| `packages/engine/src/`                           | End-of-M2 1-day `ocgcore-wasm` technical spike note / PoC                 |

## Data models and types

```ts
export type DeckZone = 'main' | 'extra' | 'side';
export type DeckFormat = 'tcg' | 'ocg';
export type DeckSortBy = 'type' | 'name' | 'level';

export interface Deck {
  id: string;
  name: string;
  format: DeckFormat;
  createdAt: string;
  updatedAt: string;
  main: number[];
  extra: number[];
  side: number[];
}

export interface DeckTypeBreakdown {
  monster: number;
  spell: number;
  trap: number;
  unknown: number;
}

export interface DeckCounts {
  main: number;
  extra: number;
  side: number;
  breakdown: DeckTypeBreakdown;
}

export interface DeckBackupPayload {
  version: 1;
  exportedAt: string;
  decks: Deck[];
}
```

## Interfaces and contracts

- `resolveDefaultZone(card: Pick<Card, 'frameType'>): 'main' | 'extra'`
- `addCardToDeck(deck: Deck, card: Card, targetZone?: DeckZone, now?: string): Result<Deck, DeckMutationError>`
- `removeCardFromDeck(deck: Deck, zone: DeckZone, index: number, now?: string): Result<Deck, DeckMutationError>`
- `moveCardBetweenZones(deck: Deck, fromZone: DeckZone, fromIndex: number, toZone: DeckZone, toIndex?: number, now?: string): Result<Deck, DeckMutationError>`
- `reorderZone(deck: Deck, zone: DeckZone, fromIndex: number, toIndex: number, now?: string): Result<Deck, DeckMutationError>`
- `sortZone(deck: Deck, zone: DeckZone, cardIndex: ReadonlyMap<number, Card>, sortBy: DeckSortBy, now?: string): Deck`
- `computeDeckCounts(deck: Deck, cardIndex: ReadonlyMap<number, Card>): DeckCounts`

## Test plan

| Acceptance / NFR     | Automated verification                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `AC-1.1`             | Component + E2E tests adding cards via add button, drag-and-drop, and keyboard shortcut                            |
| `AC-2.1`, `AC-2.2`   | Unit tests in `deck.test.ts` verifying Extra vs Main routing (including Pendulum monsters) and explicit Side moves |
| `AC-3.1`, `NFR-002`  | Component + Playwright keyboard-only E2E + `@axe-core/playwright` (`0` violations) with `aria-live` assertions     |
| `AC-4.1`             | Dexie persistence test + Playwright reload test verifying deck restoration within 500 ms                           |
| `AC-4.2`             | Component + E2E tests for create, rename, duplicate, and delete with confirmation and undo                         |
| `AC-4.3`             | Unit + E2E tests exporting JSON backup and restoring into a clean browser/DB state                                 |
| `AC-5.1`             | Unit + component tests verifying live Main/Extra/Side counts and Monster/Spell/Trap breakdown updates              |
| `AC-6.1`             | Unit + component tests verifying Token cards (`isToken: true`) are blocked with an accessible notice               |
| `AC-7.1`             | Component / E2E test verifying empty deck list offers one-click preloaded demo decks                               |
| `NFR-001`, `NFR-003` | Pure `deck-core` unit tests with ≥ 90% coverage; fast synchronous state updates verified under 100 ms              |

## Risks and mitigations

| Risk                                                                  | Mitigation                                                                                                      |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `resetLocalCatalogDb()` deletes user decks if using `Dexie.delete()`  | Scope catalog reset to `cards` and `meta` tables only, and add a regression test verifying `decks` survive.     |
| Pointer drag interferes with click or right-click quick-add/remove    | Set `PointerSensor` `activationConstraint: { distance: 6 }` and keep explicit non-drag controls on every card.  |
| Adding `@dnd-kit` and Radix Tabs exceeds 200 KB gzip initial entry JS | Keep `/deck` lazy-loaded in `App.tsx` and verify `pnpm build` bundle-size check on every PR.                    |
| Private browsing / `QuotaExceededError` breaks deck editing           | Catch storage errors in `storage.ts`, surface an accessible warning, and keep editing working in-memory/backup. |

## Rollout

1. Implement `004-deck-editor` after `005-deck-validation-and-banlists` core validator is ready (or integrate `005` inline validation as soon as both land).
2. Verify `pnpm check`, `pnpm build` (≤ 200 KB gzip initial JS), and `pnpm e2e` locally and in CI.
3. Run the 1-day `ocgcore-wasm` technical spike in `packages/engine` at the end of M2 and document findings for M5.
4. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
