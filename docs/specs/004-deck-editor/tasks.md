# Tasks 004: Deck editor

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-12-22

| ID    | Task                                                                                                                                                               | Covers                                 | Estimate | Status |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | -------- | ------ |
| T-001 | Implement pure `Deck` types, `resolveDefaultZone`, immutable zone mutations (blocking Tokens), sorting, and `computeDeckCounts` in `packages/deck-core` + tests    | FR-001, FR-003, FR-004, AC-2.1..AC-6.1 | M        | [x]    |
| T-002 | Implement pure `UndoHistory<T>` stack (≥ 50 steps) in `packages/deck-core` + unit tests                                                                            | FR-002, NFR-003                        | S        | [x]    |
| T-003 | Install `@radix-ui/react-tabs`, upgrade Dexie to `version(2)` (`decks` table) in `apps/web/src/lib/db.ts`, and update `resetLocalCatalogDb` to preserve user decks | FR-005, FR-008, AC-4.1                 | S        | [x]    |
| T-004 | Implement Dexie deck persistence (`QuotaExceededError` handling), JSON backup/restore codec, and 1–2 preloaded demo decks + unit tests                             | FR-005, FR-006, FR-009, AC-4.3, AC-7.1 | M        | [x]    |
| T-005 | Implement Zustand deck-editor store (active deck, history, CRUD: create/rename/duplicate/delete with undo, live announcements) + tests                             | FR-002, FR-006, AC-4.2                 | M        | [x]    |
| T-006 | Build Main/Extra/Side zone grids with `@dnd-kit/core` + `@dnd-kit/sortable` (`distance: 6`), `KeyboardSensor`, and explicit non-drag keyboard/right-click actions  | FR-001, FR-002, AC-1.1, AC-3.1         | L        | [x]    |
| T-007 | Build deck manager bar (deck switcher, CRUD modals with delete confirmation, format toggle, sort controls, backup/restore, demo deck onboarding) + component tests | FR-004, FR-006, FR-009, AC-4.2, AC-7.1 | M        | [x]    |
| T-008 | Build responsive `/deck` page (desktop split search+editor, mobile Radix `Tabs`), global shortcuts (`/`, `Ctrl/Cmd+Z/Y`), and inline validation markers (`005`)    | FR-002, FR-007, FR-008, NFR-001        | M        | [x]    |
| T-009 | Wire lazy `/deck` route into `App.tsx` and `AppShell.tsx` and verify bundle size remains ≤ 200 KB gzip                                                             | FR-008                                 | S        | [x]    |
| T-010 | Add Playwright E2E + `@axe-core/playwright` suite (`deck-editor.spec.ts`) covering add/move/reorder, keyboard-only editing, reload < 500 ms, backup/restore, demos | AC-1.1..AC-7.1, NFR-002                | M        | [x]    |
| T-011 | Run 1-day `ocgcore-wasm` technical spike in `packages/engine` (M2 exit criterion) and document feasibility notes for M5                                            | Roadmap M2                             | M        | [x]    |
| T-012 | Add card details, improved search/sidebar presentation, validation layout and responsive application-shell navigation for the deck editor                          | FR-007, FR-008, NFR-002                | M        | [x]    |
| T-013 | Refine unified Main/Extra/Side grids, drag previews, sorting, empty-slot rendering and component coverage                                                          | FR-001, FR-002, FR-004, AC-1.1         | M        | [x]    |
| T-014 | Enforce format banlist copy limits and 60/15 zone capacities, with accessible rejection notices and regression tests                                               | FR-001, FR-003, AC-2.1, AC-6.1         | M        | [x]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
