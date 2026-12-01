# Tasks 007: Test hand and probabilities

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-12-01

| ID    | Task                                                                                                                                                                   | Covers                                           | Estimate | Status |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------- | ------ |
| T-001 | Implement seeded PRNG (`mulberry32`) and pure hand drawing (`drawHand`, `redrawHand`, `drawNextCard`) without replacement in `packages/deck-core` + unit tests         | FR-002, FR-003, AC-1.1, AC-1.2, AC-2.1           | S        | [x]    |
| T-002 | Implement numerically stable `hypergeometric` and `atLeast` in `packages/deck-core` + unit & `fast-check` property tests                                               | FR-001, AC-3.1, AC-3.2, NFR-002                  | S        | [x]    |
| T-003 | Implement disjoint-subset partitioning, exact DP solver (≤ 6 groups / ≤ 50,000 states), seeded Monte Carlo (100k), and batch histogram + unit/property/`< 50 ms` tests | FR-004, FR-005, FR-006, AC-4.1, NFR-001, NFR-002 | L        | [x]    |
| T-004 | Add optional `probabilityGroups` to `Deck`, upgrade Dexie to `version(3)` in `db.ts`, update `storage.ts` backup codec and deck-editor store actions + unit tests      | FR-004                                           | M        | [x]    |
| T-005 | Implement `probability.worker.ts` and `probabilityClient.ts` (progress updates, `requestId` cancellation, synchronous fallback) + unit tests                           | FR-005, FR-006, NFR-001                          | M        | [x]    |
| T-006 | Extract shared card visual component from `DeckZoneGrid.tsx` for consistent card rendering across Deck Editor and Test Hand                                            | UX notes                                         | S        | [x]    |
| T-007 | Build `HandView` (synchronized Going 1st / Going 2nd toggle, Redraw, Draw next card, optional seed control) + component tests                                          | FR-002, FR-003, AC-1.1, AC-1.2, AC-2.1           | M        | [x]    |
| T-008 | Build `GroupEditor`, `ProbabilityPanel` (exact vs. `"approximate"` badge, worker progress), and `BatchHistogram` with accessible text equivalent + component tests     | FR-004, FR-005, FR-006, AC-4.1, AC-5.1           | M        | [x]    |
| T-009 | Integrate lazy-loaded `TestHandPanel` tab into `DeckEditorPage.tsx` (desktop and mobile) and verify initial JS bundle stays ≤ 200 KB gzip                              | FR-003, FR-005                                   | S        | [x]    |
| T-010 | Add Playwright E2E + `@axe-core/playwright` suite (`apps/web/e2e/test-hand.spec.ts`) covering draw/redraw, seeded determinism, overlapping groups, reload persistence  | AC-1.1..AC-5.1                                   | M        | [x]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
