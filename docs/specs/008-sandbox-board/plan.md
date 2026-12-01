# Plan 008: Sandbox board

- **Spec:** [spec.md](spec.md)
- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01

## Technical approach

Implement the Sandbox domain model, pure board transitions, Xyz/token/utilities logic, and deterministic action-log replay in pure TypeScript inside `packages/deck-core`, persist snapshots and replays in IndexedDB via Dexie `version(4)`, and build a lazy-loaded DOM/CSS + React + `@dnd-kit` board ([ADR 0011](../../adr/0011-sandbox-board-rendering.md)) as a new **Sandbox** tab inside `DeckEditorPage.tsx` (`/deck`).

### 1. Pure Sandbox domain & replay engine (`FR-001`, `FR-002`, `FR-003`, `AC-1.1`..`AC-5.1`, `NFR-001`)

- `packages/deck-core/src/sandbox/types.ts`:
  - Define zone identifiers (`mmz` 0–4, `stz` 0–4, `emz` 0–1, `field`, `gy`, `banished`, `mainDeck`, `extraDeck`, `hand`), `BoardCardInstance`, `TokenSpec`, `DuelPhase`, `DuelUtilities`, `SandboxState`, `SandboxAction`, `SandboxSnapshot`, and `SandboxReplay`.
- `packages/deck-core/src/sandbox/board.ts`:
  - `createSandboxState(deck, options)`: builds Main Deck & Extra Deck card instances with deterministic `instanceId`s, optionally shuffles using `createMulberry32`, and initializes `DuelUtilities` (`lp: 8000`, `turn: 1`, `phase: 'DP'`).
  - Zone helpers (`getZoneCards`, `findCardLocation`, `isMonsterZone`, `isPileZone`) and card-conservation validation helpers.
- `packages/deck-core/src/sandbox/actions.ts`:
  - Pure, immutable transitions for `shuffleMainDeck`, `drawFromMainDeck` (1 / 5 / 6), `millTopCard`, `moveCard` (including auto-deleting tokens when leaving the field), `setCardPosition`, `toggleCardOrientation`, `adjustCardCounter`, `setCardNote`, `attachXyzMaterial`, `detachXyzMaterial`, `spawnToken`, `removeToken`, `updateLp`, `flipCoin`, `rollDie`, `setPhase`, `nextTurn`, and `resetSandbox`.
  - `applySandboxAction(state, action, prng)` dispatching all `SandboxAction` variants uniformly so live play, undo/redo (`history.ts`), and replay playback share one source of truth.
- `packages/deck-core/src/sandbox/replay.ts`:
  - `createReplaySession`, `stepReplayForward`, `stepReplayBackward`, and `validateSandboxImportJson` (size-capped, schema-checked JSON parser for snapshots and replays per `NFR-003`).

### 2. Persistence & backup validation (`FR-009`, `AC-5.2`, `NFR-003`)

- `apps/web/src/lib/db.ts`:
  - Upgrade `YgoGaiaDb` from `version(3)` to `version(4)`, keeping `cards`, `meta`, and `decks` intact and adding `sandboxRecords: 'id, deckId, kind, updatedAt'`.
- `apps/web/src/features/sandbox/storage.ts`:
  - CRUD helpers for saving, listing, loading, and deleting `SandboxSnapshot` and `SandboxReplay` records scoped to `deckId`, plus validated JSON export/import (`MAX_SANDBOX_IMPORT_BYTES`).

### 3. Lazy-loaded UI, `@dnd-kit`, keyboard & a11y (`FR-004`..`FR-010`, `AC-6.1`, `AC-6.2`, `NFR-002`)

- `apps/web/src/features/sandbox/store.ts`:
  - Zustand store wrapping `SandboxState`, `HistoryState<SandboxState>` (`packages/deck-core/src/history.ts`), recorded `SandboxAction[]` log, active selection (`selectedInstanceId`), replay playback state (`isReplaying`, `replayIndex`, `isPlaying`), and `lastAnnouncement` for the `aria-live="polite"` region.
- `apps/web/src/features/sandbox/SandboxPanel.tsx` (lazy-loaded in `DeckEditorPage.tsx` alongside `Deck` and `Test Hand` on desktop and mobile):
  - **Board grid (`BoardGrid.tsx`, `BoardZoneSlot.tsx`, `BoardCard.tsx`):** CSS Grid layout matching standard Yu-Gi-Oh! field geometry (2 EMZ, 5 MMZ, 5 STZ, Field, Extra Deck, Main Deck, GY, Banished, Hand) with `@dnd-kit/core` drag-and-drop AND two-step keyboard selection ("Select card → press Enter/Space on destination zone or choose via action menu").
  - **Card controls (`CardActionMenu.tsx`, `XyzOverlayPopover.tsx`, `TokenDialog.tsx`):** Rotate ATK/DEF (`R`), Flip face-up/face-down (`F`), counters (`+`/`-` named/generic), notes, attach/detach Xyz materials, create/remove tokens, and move to any zone.
  - **Pile inspector (`PileInspectorDialog.tsx`):** Radix Dialog to search/filter cards in Main Deck, Extra Deck, GY, or Banished and move a chosen card to any zone or top/bottom of Deck.
  - **Duel utilities (`DuelUtilitiesBar.tsx`):** LP counter (`8000`, `±100`, `±500`, `±1000`, `÷2`, custom, reset), coin flip, d6 roll, turn counter, and phase pills (`DP`..`EP`).
  - **Snapshots & replays (`SnapshotReplayBar.tsx`):** Save/load named snapshots, record & step through action replays (back, play/pause, forward), and import/export JSON.
  - **Global keyboard handler:** Shortcuts (`R`, `F`, `D`, `Escape`, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`/`Ctrl/Cmd+Y`) guarded by `isEditableElement` so typing in inputs/notes is never hijacked.

## Affected modules

| Path                                                   | Role                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `packages/deck-core/src/sandbox/types.ts`              | Sandbox zone, card instance, token, utilities, action, snapshot & replay types  |
| `packages/deck-core/src/sandbox/board.ts`              | Initial board construction, zone lookup, and conservation invariant helpers     |
| `packages/deck-core/src/sandbox/actions.ts`            | Pure board transitions, Xyz/token/duel-utility handlers, `applySandboxAction`   |
| `packages/deck-core/src/sandbox/replay.ts`             | Replay stepping and size-limited JSON import/export validation                  |
| `packages/deck-core/src/index.ts`                      | Re-export Sandbox types and pure functions                                      |
| `apps/web/src/lib/db.ts`                               | Dexie `version(4)` adding `sandboxRecords` table                                |
| `apps/web/src/features/sandbox/storage.ts`             | IndexedDB snapshot/replay persistence and validated JSON export/import          |
| `apps/web/src/features/sandbox/store.ts`               | Zustand Sandbox store with undo/redo, selection, replay, and `aria-live` state  |
| `apps/web/src/features/sandbox/SandboxPanel.tsx`       | Lazy-loaded Sandbox root with `@dnd-kit`, keyboard shortcuts, and `aria-live`   |
| `apps/web/src/features/sandbox/components/*`           | Board grid, zone slots, card tiles, pile inspector, Xyz, tokens, utilities, bar |
| `apps/web/src/features/deck-editor/DeckEditorPage.tsx` | Integrate lazy-loaded `Sandbox` tab (desktop and mobile)                        |
| `apps/web/e2e/sandbox.spec.ts`                         | Playwright + `@axe-core/playwright` E2E suite for M4                            |

## Data models and types

```ts
export type SingleSlotZoneId = 'field';
export type IndexedZoneId = 'mmz' | 'stz' | 'emz';
export type PileZoneId = 'gy' | 'banished' | 'mainDeck' | 'extraDeck' | 'hand';

export type ZoneRef =
  | { zone: 'field' }
  | { zone: 'mmz'; index: 0 | 1 | 2 | 3 | 4 }
  | { zone: 'stz'; index: 0 | 1 | 2 | 3 | 4 }
  | { zone: 'emz'; index: 0 | 1 }
  | { zone: PileZoneId };

export type CardPosition = 'attack' | 'defense';
export type CardOrientation = 'face-up' | 'face-down';
export type DuelPhase = 'DP' | 'SP' | 'MP1' | 'BP' | 'MP2' | 'EP';

export interface TokenSpec {
  name: string;
  atk: number;
  def: number;
  level: number;
  attribute?: string;
  monsterType?: string;
}

export interface BoardCardInstance {
  instanceId: string;
  cardId: number;
  position: CardPosition;
  orientation: CardOrientation;
  counters: Record<string, number>;
  note: string;
  xyzMaterials: BoardCardInstance[];
  isToken: boolean;
  tokenSpec?: TokenSpec;
}

export interface DuelUtilities {
  lp: number;
  turn: number;
  phase: DuelPhase;
  lastCoin?: 'heads' | 'tails';
  lastDie?: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface SandboxState {
  deckId: string;
  seed: number;
  mmz: [
    BoardCardInstance | null,
    BoardCardInstance | null,
    BoardCardInstance | null,
    BoardCardInstance | null,
    BoardCardInstance | null,
  ];
  stz: [
    BoardCardInstance | null,
    BoardCardInstance | null,
    BoardCardInstance | null,
    BoardCardInstance | null,
    BoardCardInstance | null,
  ];
  emz: [BoardCardInstance | null, BoardCardInstance | null];
  field: BoardCardInstance | null;
  gy: BoardCardInstance[];
  banished: BoardCardInstance[];
  mainDeck: BoardCardInstance[];
  extraDeck: BoardCardInstance[];
  hand: BoardCardInstance[];
  utilities: DuelUtilities;
}

export type SandboxAction =
  | { type: 'shuffleMainDeck' }
  | { type: 'draw'; count: 1 | 5 | 6 }
  | { type: 'millTop' }
  | { type: 'moveCard'; instanceId: string; target: ZoneRef; position?: 'top' | 'bottom' }
  | { type: 'setPosition'; instanceId: string; position: CardPosition }
  | { type: 'toggleOrientation'; instanceId: string }
  | { type: 'adjustCounter'; instanceId: string; counterName: string; delta: number }
  | { type: 'setNote'; instanceId: string; note: string }
  | { type: 'attachXyzMaterial'; materialInstanceId: string; hostInstanceId: string }
  | {
      type: 'detachXyzMaterial';
      hostInstanceId: string;
      materialInstanceId: string;
      target: ZoneRef;
    }
  | { type: 'spawnToken'; target: ZoneRef; spec: TokenSpec }
  | { type: 'removeToken'; instanceId: string }
  | { type: 'adjustLp'; delta: number }
  | { type: 'setLp'; lp: number }
  | { type: 'halveLp' }
  | { type: 'flipCoin' }
  | { type: 'rollDie' }
  | { type: 'setPhase'; phase: DuelPhase }
  | { type: 'nextTurn' }
  | { type: 'reset' };

export interface SandboxSnapshot {
  id: string;
  deckId: string;
  kind: 'snapshot';
  name: string;
  state: SandboxState;
  createdAt: string;
  updatedAt: string;
}

export interface SandboxReplay {
  id: string;
  deckId: string;
  kind: 'replay';
  name: string;
  initialState: SandboxState;
  actions: SandboxAction[];
  createdAt: string;
  updatedAt: string;
}
```

## Test plan

| Acceptance / NFR   | Automated verification                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`, `AC-1.2` | Unit tests in `packages/deck-core/src/sandbox/board.test.ts` verifying all zones, deck loading, and seeded deterministic draws    |
| `AC-2.1`, `AC-2.2` | Unit + component tests verifying moves, rotations, flips, counters, and notes                                                     |
| `AC-3.1`, `AC-3.2` | Unit + component tests verifying Xyz material attach/detach and token spawn/auto-delete                                           |
| `AC-4.1`           | Unit + component tests verifying LP deltas/halve/reset, coin flip, d6 roll, turn/phase controls                                   |
| `AC-5.1`, `AC-5.2` | Unit + store + IndexedDB + E2E tests verifying undo/redo, Dexie `version(4)` reload persistence, replay stepping, and JSON import |
| `AC-6.1`, `AC-6.2` | Component + Playwright E2E + `@axe-core/playwright` (`0` violations) tests verifying keyboard-only play and `aria-live` output    |
| `NFR-001`          | `fast-check` property tests verifying card-conservation across arbitrary action sequences + ≥ 90% coverage in `deck-core`         |
| `NFR-002`          | `pnpm build` bundle check confirming initial JS stays ≤ 200 KB gzip with `SandboxPanel` lazy-loaded                               |
| `NFR-003`          | Unit tests verifying oversized/malformed snapshot & replay JSON imports are rejected safely                                       |

## Risks and mitigations

| Risk                                                              | Mitigation                                                                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Responsive field layout (12+ zones) overflows mobile viewports    | Use compact CSS Grid breakpoints with horizontal scroll/collapsible piles on narrow screens and full grid on lg |
| Drag-and-drop only flow excludes keyboard or screen-reader users  | Pair `@dnd-kit` with two-step keyboard selection, per-card action menus, shortcuts, and `aria-live` output      |
| Global shortcuts (`R`, `F`, `D`) fire while typing notes or names | Guard shortcuts with `isEditableElement(event.target)` before handling                                          |
| Replay divergence if RNG calls are not reproducible               | Store `seed` on `SandboxState` and thread deterministic PRNG state through `applySandboxAction`                 |
| Dexie `version(4)` migration affects existing M1–M3 user data     | Preserve `cards`, `meta`, and `decks` store schemas unchanged and test migration on an existing v3 database     |

## Rollout

1. Implement `packages/deck-core/src/sandbox/` (`types.ts`, `board.ts`, `actions.ts`, `replay.ts`) with unit and `fast-check` property tests (`T-001`–`T-003`).
2. Add Dexie `version(4)` and `storage.ts` with validated JSON export/import (`T-004`).
3. Build `store.ts` and Sandbox UI components (`T-005`–`T-009`), then wire the lazy-loaded `Sandbox` tab into `DeckEditorPage.tsx` (`T-010`).
4. Add Playwright E2E + `@axe-core/playwright` suite (`T-011`) and verify `pnpm check`, `pnpm build`, and `pnpm e2e`.
5. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
- [ADR 0011: Sandbox board rendering](../../adr/0011-sandbox-board-rendering.md)
