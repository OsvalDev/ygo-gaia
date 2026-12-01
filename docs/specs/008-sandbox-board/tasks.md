# Tasks 008: Sandbox board

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-12-01

| ID    | Task                                                                                                                                                | Covers                                   | Estimate | Status |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------- | ------ |
| T-001 | Define pure Sandbox types (`ZoneRef`, `BoardCardInstance`, `TokenSpec`, `DuelUtilities`, `SandboxState`, `SandboxAction`, snapshots/replays)        | FR-001, AC-1.1                           | S        | [ ]    |
| T-002 | Implement `board.ts` & `actions.ts` in `packages/deck-core/src/sandbox/` (moves, flips, rotations, counters, notes, Xyz, tokens, utilities) + tests | FR-002, AC-1.1..AC-4.1, NFR-001          | L        | [ ]    |
| T-003 | Implement `replay.ts`, `history.ts` integration, `fast-check` card-conservation property tests, and size-limited JSON validation + tests            | FR-003, AC-5.1, AC-5.2, NFR-001, NFR-003 | M        | [ ]    |
| T-004 | Upgrade `YgoGaiaDb` to Dexie `version(4)` (`sandboxRecords`) and implement `features/sandbox/storage.ts` + migration/validation unit tests          | FR-009, AC-5.2, NFR-003                  | M        | [ ]    |
| T-005 | Build Zustand `features/sandbox/store.ts` with undo/redo, two-step keyboard selection, replay playback, and `aria-live` announcements + tests       | FR-003, FR-010, AC-5.1, AC-6.1, AC-6.2   | M        | [ ]    |
| T-006 | Build DOM/CSS + `@dnd-kit` board components (`BoardGrid`, `BoardZoneSlot`, `BoardCard`) with responsive layout and accessible labels                | FR-004, AC-1.1, AC-2.1, AC-2.2           | L        | [ ]    |
| T-007 | Build `CardActionMenu`, `PileInspectorDialog` (Main/Extra/GY/Banished search & move), `XyzOverlayPopover`, and `TokenDialog` + component tests      | FR-005, FR-006, FR-007, AC-3.1, AC-3.2   | M        | [ ]    |
| T-008 | Build `DuelUtilitiesBar` (LP, coin, d6, turn, phase) and `SnapshotReplayBar` (save/load, step/play replay, JSON import/export) + component tests    | FR-008, FR-009, AC-4.1, AC-5.2           | M        | [ ]    |
| T-009 | Wire global keyboard shortcuts (guarded by `isEditableElement`) and `aria-live="polite"` region in `SandboxPanel.tsx` + component tests             | FR-010, AC-6.1, AC-6.2                   | S        | [ ]    |
| T-010 | Integrate lazy-loaded `Sandbox` tab into `DeckEditorPage.tsx` (desktop and mobile) and verify initial JS bundle stays ≤ 200 KB gzip                 | FR-004, NFR-002                          | S        | [ ]    |
| T-011 | Add Playwright E2E + `@axe-core/playwright` suite (`apps/web/e2e/sandbox.spec.ts`) covering keyboard play, Xyz, tokens, utilities, and persistence  | AC-1.1..AC-6.2                           | M        | [ ]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
