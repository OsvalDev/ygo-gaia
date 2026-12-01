# Plan 007: Test hand and probabilities

- **Spec:** [spec.md](spec.md)
- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01

## Technical approach

Implement opening-hand simulation and exact/approximate probability analysis in pure TypeScript inside `packages/deck-core`, backed by a dedicated Web Worker for heavy Monte Carlo and batch simulations, and integrated into `apps/web` as a lazy-loaded tab/panel inside `DeckEditorPage` (`/deck`).

### 1. Seeded PRNG & hand drawing (`FR-002`, `FR-003`, `AC-1.1`, `AC-1.2`, `AC-2.1`)

- `packages/deck-core/src/probability/prng.ts`:
  - Implement `createMulberry32(seed: number): Prng` returning a deterministic `next(): number` in `[0, 1)` plus `normalizeSeed(seed?: number | string): number` so tests and shareable hands reproduce identical draws (`AC-1.2`).
- `packages/deck-core/src/probability/hand.ts`:
  - Implement Fisher–Yates partial/full shuffle without replacement over Main Deck indices (`0..N-1`) so duplicate card copies are tracked as distinct deck positions (`AC-1.1`).
  - `drawHand(mainDeck, turnOrder, prng)`: draws 5 cards (`'first'`) or 6 cards (`'second'`) and retains the remaining deck order for subsequent draws.
  - `redrawHand(state, turnOrder, prng)`: returns all cards to the Main Deck and draws a fresh opening hand (`AC-2.1`).
  - `drawNextCard(state)`: pops the next card from the remaining deck into `hand` (no-op when the deck is empty).

### 2. Hypergeometric math (`FR-001`, `AC-3.1`, `AC-3.2`, `NFR-002`)

- `packages/deck-core/src/probability/hypergeometric.ts`:
  - Compute log-combinations `logChoose(n, k)` via a precomputed `logFactorial` table (with Stirling/Lanczos fallback for larger `n` in batch simulations) or BigInt-free iterative log-sum products for numerical stability.
  - `hypergeometric(N, K, n, k)`: handles edge cases cleanly (`K <= 0`, `k < 0`, `k > min(K, n)`, `n - k > N - K` → `0`; `N = 0` and `n = 0` and `k = 0` → `1`) and clamps floating-point results to `[0, 1]`.
  - `atLeast(N, K, n, k)`: returns `1` for `k <= 0`, `0` for `k > min(K, n)`, and `1 - sum_{i=0}^{k-1} hypergeometric(N, K, n, i)` (or direct upper tail) matching `1 - C(37,5)/C(40,5) ≈ 0.3375` within `1e-9` (`AC-3.1`, `AC-3.2`).

### 3. Overlapping groups, exact DP & Monte Carlo fallback (`FR-004`, `FR-005`, `FR-006`, `AC-4.1`, `NFR-001`)

- `packages/deck-core/src/probability/groups.ts`:
  - Represent each card position in the Main Deck by a bitmask of the groups it belongs to (`1 << groupIndex`), partitioning the `N` Main Deck cards into disjoint intersection buckets `{ mask, count }`.
  - **Automatic Exact vs. Monte Carlo threshold:**
    - Use **exact DP / multivariate hypergeometric** when `groups.length <= 6` and the estimated DP state count (`∏ (min(group.minCount, n) + 1)`) is `<= 50_000`.
    - DP processes one disjoint bucket at a time, tracking the capped count vector `(c_0, ..., c_{G-1})` where `c_g = min(drawn_in_group_g, minCount_g)` and weighting transitions by `C(bucketCount, t)` divided by `C(N, n)` at the end. This guarantees exactness for overlapping groups and runs in `< 50 ms` for `N <= 60` and `G <= 6` (`AC-4.1`, `NFR-001`).
    - When `groups.length > 6` or DP states `> 50_000`, switch automatically to seeded **Monte Carlo (`100_000` iterations)** and flag the result with `isApproximate: true` (`FR-005`).
  - Also compute per-group individual probabilities (`atLeast(N, groupCardCount, n, group.minCount)`) and support configurable batch simulation (`simulateBatchHands`) returning a histogram of matching-group counts or target hits (`FR-006`).

### 4. Persistence & Deck Editor store (`FR-004`)

- `packages/deck-core/src/deck.ts`:
  - Add optional `probabilityGroups?: ProbabilityGroup[]` to `Deck` (normalized/omitted cleanly when empty).
- `apps/web/src/lib/db.ts`:
  - Upgrade `YgoGaiaDb` from `version(2)` to `version(3)` (keeping the `decks: 'id, name, format, updatedAt'` store indexes) so existing M2 decks remain intact and gain `probabilityGroups` support seamlessly.
- `apps/web/src/features/deck-editor/storage.ts`:
  - Update `isValidDeckRecord` and `parseDecksBackup` to validate optional `probabilityGroups` if present and default missing `probabilityGroups` to `undefined`/`[]` for full backwards compatibility with M2 backups.
- `apps/web/src/features/deck-editor/store.ts`:
  - Add store actions to create, update, delete, and toggle card membership in `probabilityGroups` on the active deck (recorded in undo/redo history and persisted via Dexie).

### 5. Web Worker & UI integration (`FR-003`, `FR-005`, `FR-006`, `AC-5.1`, `NFR-001`)

- `apps/web/src/features/test-hand/probability.worker.ts` & `probabilityClient.ts`:
  - Mirror the pattern in `apps/web/src/features/card-search/searchClient.ts`: run Monte Carlo (100k iterations) and batch simulations off the main thread, emit periodic `progress` messages (`0..1`), discard stale `requestId` responses, and fall back to synchronous execution when `Worker` is unavailable (e.g., jsdom tests).
- Shared card component:
  - Extract a reusable `CardTile` visual component from `apps/web/src/features/deck-editor/components/DeckZoneGrid.tsx` so `HandView` renders cards with the exact same artwork, fallback, and banlist badge styling (`UX notes`).
- `apps/web/src/features/test-hand/`:
  - `TestHandPanel.tsx` (lazy-loaded inside `DeckEditorPage.tsx` as a tab alongside `Deck` on both desktop and mobile, keeping no extra route in `AppShell.tsx` and preserving the ≤ 200 KB gzip initial JS budget).
  - Synchronized **Going 1st (`n = 5`) / Going 2nd (`n = 6`)** toggle driving both `HandView` and `ProbabilityPanel`.
  - `HandView.tsx`: displays drawn cards, **Redraw**, **Draw next card**, and optional deterministic seed input/copy.
  - `GroupEditor.tsx` & `ProbabilityPanel.tsx`: tag Main Deck cards into overlapping named groups with minimum counts; show exact or `"approximate"` Monte Carlo combined & per-group probabilities, progress bar during Worker runs, optional batch simulation controls, and an accessible histogram with a text/table equivalent (`AC-5.1`).

## Affected modules

| Path                                                    | Role                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `packages/deck-core/src/probability/prng.ts`            | Seeded `mulberry32` PRNG and seed normalization                                      |
| `packages/deck-core/src/probability/hand.ts`            | Pure `drawHand`, `redrawHand`, `drawNextCard` without replacement                    |
| `packages/deck-core/src/probability/hypergeometric.ts`  | Numerically stable `hypergeometric` and `atLeast`                                    |
| `packages/deck-core/src/probability/groups.ts`          | Disjoint-subset partitioning, exact DP solver, Monte Carlo fallback, batch histogram |
| `packages/deck-core/src/deck.ts`                        | Optional `probabilityGroups?: ProbabilityGroup[]` on `Deck`                          |
| `packages/deck-core/src/index.ts`                       | Re-export probability types and functions                                            |
| `apps/web/src/lib/db.ts`                                | Dexie `version(3)` migration preserving existing decks                               |
| `apps/web/src/features/deck-editor/storage.ts`          | Backwards-compatible backup/restore validation for `probabilityGroups`               |
| `apps/web/src/features/deck-editor/store.ts`            | Actions to manage `probabilityGroups` on the active deck                             |
| `apps/web/src/features/deck-editor/components/`         | Extract shared card tile from `DeckZoneGrid.tsx`                                     |
| `apps/web/src/features/deck-editor/DeckEditorPage.tsx`  | Lazy-loaded `TestHand` tab integration (desktop + mobile)                            |
| `apps/web/src/features/test-hand/probability.worker.ts` | Web Worker for 100k Monte Carlo & batch simulations with progress                    |
| `apps/web/src/features/test-hand/probabilityClient.ts`  | Typed Worker client with request cancellation and sync fallback                      |
| `apps/web/src/features/test-hand/components/`           | `TestHandPanel`, `HandView`, `GroupEditor`, `ProbabilityPanel`, `BatchHistogram`     |
| `apps/web/e2e/test-hand.spec.ts`                        | Playwright + `@axe-core/playwright` E2E suite for M3                                 |

## Data models and types

```ts
export type TurnOrder = 'first' | 'second';

export interface Prng {
  next: () => number;
}

export interface HandState {
  seed: number;
  turnOrder: TurnOrder;
  hand: number[];
  remaining: number[];
}

export interface ProbabilityGroup {
  id: string;
  name: string;
  minCount: number;
  cardIds: number[];
}

export interface GroupProbability {
  groupId: string;
  name: string;
  matchingCardsInDeck: number;
  minCount: number;
  probability: number;
}

export interface CombinedProbabilityResult {
  mode: 'exact' | 'monte-carlo';
  isApproximate: boolean;
  iterations?: number;
  dpStates?: number;
  combinedProbability: number;
  perGroup: GroupProbability[];
}

export interface HistogramBucket {
  value: number;
  count: number;
  frequency: number;
}

export interface BatchSimulationResult {
  iterations: number;
  successCount: number;
  successRate: number;
  histogram: HistogramBucket[];
}

export type ProbabilityWorkerRequest =
  | {
      type: 'combined';
      requestId: number;
      mainDeck: number[];
      groups: ProbabilityGroup[];
      drawCount: number;
      seed: number;
      iterations: number;
    }
  | {
      type: 'batch';
      requestId: number;
      mainDeck: number[];
      groups: ProbabilityGroup[];
      drawCount: number;
      seed: number;
      iterations: number;
    };

export type ProbabilityWorkerResponse =
  | { type: 'progress'; requestId: number; progress: number }
  | { type: 'combined-result'; requestId: number; result: CombinedProbabilityResult }
  | { type: 'batch-result'; requestId: number; result: BatchSimulationResult }
  | { type: 'error'; requestId: number; message: string };
```

## Interfaces and contracts

- `createMulberry32(seed: number): Prng`
- `drawHand(mainDeck: ReadonlyArray<number>, turnOrder: TurnOrder, prng: Prng, seed?: number): HandState`
- `redrawHand(state: HandState, mainDeck: ReadonlyArray<number>, prng: Prng, seed?: number): HandState`
- `drawNextCard(state: HandState): HandState`
- `hypergeometric(N: number, K: number, n: number, k: number): number`
- `atLeast(N: number, K: number, n: number, k: number): number`
- `estimateDpStateCount(groups: ReadonlyArray<ProbabilityGroup>, drawCount: number): number`
- `computeCombinedProbability(mainDeck: ReadonlyArray<number>, groups: ReadonlyArray<ProbabilityGroup>, drawCount: number, options?: { seed?: number; iterations?: number }): CombinedProbabilityResult`
- `simulateBatchHands(mainDeck: ReadonlyArray<number>, groups: ReadonlyArray<ProbabilityGroup>, drawCount: number, iterations: number, prng: Prng): BatchSimulationResult`

## Test plan

| Acceptance / NFR | Automated verification                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`         | Unit tests in `hand.test.ts` verifying 5 (Going 1st) / 6 (Going 2nd) distinct Main Deck positions without replacement                          |
| `AC-1.2`         | Unit tests in `prng.test.ts` & `hand.test.ts` verifying identical hands for identical seeds                                                    |
| `AC-2.1`         | Unit + component tests verifying `redrawHand` returns all cards to the deck and `drawNextCard` advances from remaining positions               |
| `AC-3.1`         | Unit tests in `hypergeometric.test.ts` verifying `atLeast(40, 3, 5, 1)` matches `1 - C(37,5)/C(40,5) ≈ 0.3375` within `1e-9`                   |
| `AC-3.2`         | Unit tests verifying `K = 0` and `k > min(K, n)` return `0`, and `k <= 0` returns `1` without NaN or errors                                    |
| `AC-4.1`         | Unit tests in `groups.test.ts` comparing exact DP on overlapping groups against brute-force enumeration and Monte Carlo                        |
| `AC-5.1`         | Component + Playwright + `@axe-core/playwright` (`0` violations) tests verifying text equivalents for probabilities & histogram                |
| `NFR-001`        | Performance unit test verifying exact DP completes in `< 50 ms` for 60 cards / 6 groups; Worker progress tested in `probabilityClient.test.ts` |
| `NFR-002`        | `fast-check` property tests verifying probabilities ∈ `[0, 1]`, monotonic in `K`, and `sum_{k=0}^{min(K,n)} P(X = k) = 1`                      |

## Risks and mitigations

| Risk                                                                 | Mitigation                                                                                                   |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| DP state explosion with high `minCount` across 6 overlapping groups  | Compute `estimateDpStateCount` upfront; automatically switch to 100k Monte Carlo Worker above 50,000 states. |
| Monte Carlo or large batch simulations block the UI thread           | Run heavy simulations in `probability.worker.ts` with `requestId` cancellation and progress updates.         |
| Adding Test Hand UI increases initial JS bundle past 200 KB gzip     | Lazy-load `TestHandPanel` only when the Test Hand tab is opened inside `/deck`; verify via `pnpm build`.     |
| Dexie `version(3)` or `probabilityGroups` breaks existing M2 backups | Keep `probabilityGroups` optional on `Deck` and normalize missing fields cleanly in `parseDecksBackup`.      |
| Histogram chart is inaccessible to screen-reader or keyboard users   | Render an accessible summary + semantic data table alongside any visual bars (`AC-5.1`).                     |

## Rollout

1. Implement `packages/deck-core` probability math, hand drawing, and property/performance tests (`T-001`–`T-003`), keeping line/branch coverage ≥ 90%.
2. Add Dexie `version(3)`, backup compatibility, and store actions (`T-004`).
3. Implement `probability.worker.ts`, `probabilityClient.ts`, shared card tile, and lazy-loaded `TestHandPanel` inside `DeckEditorPage` (`T-005`–`T-009`).
4. Add Playwright E2E + axe suite (`T-010`) and verify `pnpm check`, `pnpm build` (≤ 200 KB gzip), and `pnpm e2e`.
5. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
