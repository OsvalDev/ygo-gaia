# Plan 003: Card search and filters

- **Spec:** [spec.md](spec.md)
- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-30
- **Last updated:** 2026-11-30

## Technical approach

Implement an instant, offline-capable client-side card catalog and search experience inside `apps/web` backed by Dexie (IndexedDB), a MiniSearch Web Worker, URL-synced Zustand state, TanStack Virtual rendering, Radix UI dialogs, and a basic app-shell Service Worker via `vite-plugin-pwa`.

### Module layout & architectural boundaries

- `apps/web/src/lib/db.ts`: Shared Dexie v1 database (`YgoGaiaDb`) containing `cards` and `meta` object stores (designed so M2 can add `decks` cleanly in v2).
- `apps/web/src/features/card-search/`: Self-contained feature module exposing only its public components, hooks, and types through `index.ts` (enforced by `eslint.config.js`).
- Keep the card catalog route lazy-loaded in `apps/web/src/app/router.tsx` so initial entry JS remains well below the 200 KB gzip budget.

### Stale-while-revalidate catalog loader & corruption recovery (`FR-001`, `AC-6.1`)

- On app startup / catalog mount:
  1. Read cached cards and stored manifest metadata from IndexedDB immediately so the UI renders with zero network blocking when cache is present.
  2. In the background, fetch `${VITE_ASSET_ORIGIN}/manifest.json` (or local fixture path when `VITE_ASSET_ORIGIN` is unset).
  3. If `manifest.version` (or `sha256`) differs from IndexedDB `meta`, download `cardsUrl`, verify its `sha256` digest via `crypto.subtle.digest`, replace the `cards` and `meta` tables in a single Dexie transaction, and signal the search worker to re-index.
  4. If the network request fails or the browser is offline while cached data exists, keep serving the cached dataset silently with a non-blocking status indicator (stale-while-revalidate).
- Wrap IndexedDB reads/writes in explicit error handling for `DatabaseClosedError`, quota errors, or schema/data corruption and expose an accessible **"Reset local cache"** recovery action that deletes/reopens the database and re-fetches from R2.

### MiniSearch Web Worker (`FR-002`, `AC-1.1`, `AC-1.2`, `NFR-001`)

- Build and query the MiniSearch index inside a dedicated Vite module Web Worker (`search.worker.ts`) so the main UI thread never blocks for more than 50 ms during initial indexing of ~14,000 cards.
- Index `name` (boost `3`) and `desc` (boost `1`) with `prefix: true` and `fuzzy: 0.2` (supporting 1-character typos on card names).
- Communicate with the worker via typed request/response messages with monotonically increasing request IDs so stale responses from rapid typing are discarded cleanly.

### Pure filter engine, sorting & URL sync (`FR-003`, `FR-004`, `FR-007`, `AC-2.1`, `AC-2.2`, `AC-3.1`)

- Implement pure, framework-free filter, sort, and URL codec functions:
  - **AND** across active filter dimensions; **OR** within multi-select values of a single dimension (`frameType`, `attribute`, `race`, `level`/`rank`/`linkRating`, `pendulumScale`, `archetypes`, `banlist`, `formatLegality`).
  - **ATK / DEF range filters (`AC-2.2`):** exclude `'unknown'` (`?`) and `null` (Spells, Traps, Link monster DEF) whenever a numeric min/max is active, unless the explicit **"Include `?`"** toggle is enabled.
  - **Sorting:** `relevance` (default when query is non-empty), `name`, `atk`, `def`, `level` (ascending/descending).
- Hold active filter/sort/view/selected-card state in a Zustand store synchronized bidirectionally with React Router `useSearchParams` so any filtered view can be shared or restored by URL.

### Virtualized results, keyboard navigation & card detail panel (`FR-005`, `FR-006`, `FR-008`, `AC-4.1`, `AC-5.1`, `NFR-002`)

- Render results with `@tanstack/react-virtual` supporting two modes:
  - **Grid mode:** responsive multi-column virtualized rows displaying lazy-loaded `small` WebP card art with an accessible placeholder fallback when `image.small` is `null` or fails to load.
  - **Compact list mode:** text-only dense rows for fast scanning.
- Implement roving `tabIndex` keyboard navigation across the grid/list (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter` to open detail, `Escape` to close and restore focus to the active card).
- Render filters in a persistent sidebar on desktop (`lg:` and up) and a Radix UI `Dialog` bottom sheet on mobile/tablet.
- Render the card detail panel with Radix UI `Dialog` showing `large` WebP art, formatted stats (`'unknown'` → `?`, `null` → `—` / N/A), Link markers, Pendulum scale, full effect text, TCG/OCG banlist badges, and archetypes.
- Announce result counts, loading, empty, and error states via an `aria-live="polite"` status region (`FR-008`, `NFR-002`).

### App-shell Service Worker (`FR-009`, `AC-6.1`)

- Configure `vite-plugin-pwa` (`registerType: 'autoUpdate'`) in `apps/web/vite.config.ts` to precache the built Vite app shell (`index.html`, JS, CSS) with `navigateFallback: '/index.html'` and a bounded `CacheFirst` runtime rule for R2 WebP images (`images/*.webp`), while Dexie continues to own `manifest.json` and `cards.json` freshness.
- Verify the generated Service Worker script complies with the strict `Content-Security-Policy` (`script-src 'self'`, `worker-src 'self'` if needed — verify and update `_headers` plugin if required).

### Fixture-backed E2E & bundle budget (`NFR-003`)

- Add Playwright tests (`apps/web/e2e/card-search.spec.ts`) serving committed fixtures from `packages/card-data/fixtures/` locally via Playwright route interception or a static fixture mount (zero live R2 dependency in CI), covering search, 1-char typo fuzzy matching, combined filters, ATK `?` semantics, URL state restoration, keyboard grid/dialog navigation, offline reload (`AC-6.1`), and `@axe-core/playwright` WCAG 2.2 AA validation.

## Affected modules

| Path                                                 | Role                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `apps/web/package.json`                              | Add `dexie`, `minisearch`, `zustand`, `@tanstack/react-virtual`, `@radix-ui/react-dialog`, `vite-plugin-pwa` |
| `apps/web/vite.config.ts`                            | Configure `vite-plugin-pwa` app-shell Service Worker and CSP compatibility                                   |
| `apps/web/src/lib/db.ts`                             | Shared Dexie v1 database (`cards`, `meta`)                                                                   |
| `apps/web/src/features/card-search/loader.ts`        | Stale-while-revalidate `manifest.json` + `cards.json` loader, `sha256` check, corruption recovery            |
| `apps/web/src/features/card-search/filters.ts`       | Pure filter/sort logic and URL query-string serializer/parser                                                |
| `apps/web/src/features/card-search/search.worker.ts` | MiniSearch Web Worker for non-blocking index build and fuzzy/prefix search                                   |
| `apps/web/src/features/card-search/store.ts`         | Zustand catalog + filter store synced with React Router `useSearchParams`                                    |
| `apps/web/src/features/card-search/components/`      | Search bar, desktop sidebar / mobile Radix sheet, virtualized grid/list, Radix detail modal                  |
| `apps/web/src/features/card-search/index.ts`         | Public feature barrel export                                                                                 |
| `apps/web/src/app/router.tsx`                        | Lazy-loaded catalog route in the accessible app shell                                                        |
| `apps/web/e2e/card-search.spec.ts`                   | Fixture-backed Playwright + axe E2E suite including offline reload                                           |

## Data models and types

```ts
export type CardSortField = 'relevance' | 'name' | 'atk' | 'def' | 'level';
export type SortDirection = 'asc' | 'desc';
export type ResultsViewMode = 'grid' | 'list';

export interface CardFilterState {
  query: string;
  frames: FrameType[];
  attributes: string[];
  races: string[];
  levels: number[];
  pendulumScales: number[];
  atkMin: number | null;
  atkMax: number | null;
  includeUnknownAtk: boolean;
  defMin: number | null;
  defMax: number | null;
  includeUnknownDef: boolean;
  archetypes: string[];
  format: 'tcg' | 'ocg';
  banlistStatuses: BanlistStatus[];
  legalities: FormatLegality[];
  sortBy: CardSortField;
  sortDir: SortDirection;
  viewMode: ResultsViewMode;
  selectedCardId: number | null;
}

export interface CatalogMetaRecord {
  key: 'manifest';
  manifest: CardManifest;
  syncedAt: string;
}
```

## Interfaces and contracts

### URL query-string schema (`FR-007`, `AC-3.1`)

- `q`: search query string
- `frame`, `attr`, `race`, `lvl`, `scale`, `arch`, `ban`, `leg`: comma-separated multi-select filter values
- `atkMin`, `atkMax`, `atkUnknown` (`1`), `defMin`, `defMax`, `defUnknown` (`1`)
- `fmt`: `tcg | ocg` (defaults to `tcg` when omitted)
- `sort`, `dir`, `view`: sort field, direction, and `grid | list`
- `card`: selected card passcode (`id`) for deep-linking the detail panel

### Web Worker protocol (`search.worker.ts`)

- `INIT`: `{ type: 'init'; cards: Array<Pick<Card, 'id' | 'name' | 'desc'>> }` → `{ type: 'ready'; count: number; durationMs: number }`
- `SEARCH`: `{ type: 'search'; requestId: number; query: string }` → `{ type: 'results'; requestId: number; ids: number[]; durationMs: number }`

## Test plan

| Acceptance / NFR             | Automated verification                                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`, `NFR-001`          | Vitest benchmark test indexing and querying 14,000 synthetic cards asserting p95 query time < 50 ms                  |
| `AC-1.2`                     | Unit test verifying 1-character typo query matches expected card name                                                |
| `AC-2.1`, `AC-2.2`           | Unit tests verifying AND/OR filter combinations and ATK/DEF range exclusion of `'unknown'` and `null` unless toggled |
| `AC-3.1`                     | Unit test for URL round-trip serialization + Playwright E2E test restoring filtered view from URL                    |
| `AC-4.1`                     | Component + Playwright E2E test navigating grid with Arrow keys, opening detail with Enter, closing with Escape      |
| `AC-5.1`                     | Component / E2E test verifying virtualizer renders only visible viewport items over large result sets                |
| `AC-6.1`, `FR-001`, `FR-009` | Unit tests for stale-while-revalidate & IndexedDB corruption recovery + Playwright offline reload test with SW       |
| `FR-008`, `NFR-002`          | Component test verifying `aria-live="polite"` announcements + Playwright `@axe-core/playwright` (`0` violations)     |
| `NFR-003`                    | Playwright suite runs offline-capable against committed `packages/card-data/fixtures/` with zero live R2 requests    |

## Risks and mitigations

| Risk                                                                | Mitigation                                                                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Strict CSP (`script-src 'self'`) blocks Service Worker or Worker    | Verify both `vite-plugin-pwa` SW and Vite module Worker load under `_headers` CSP in Playwright preview tests.     |
| Adding 6 libraries pushes initial entry bundle over 200 KB gzip     | Keep all `card-search` dependencies inside the lazy-loaded catalog route chunk and verify with `pnpm build`.       |
| Vitest `fake-indexeddb` behavior differs from Chromium IndexedDB    | Test Dexie logic with `fake-indexeddb` in Vitest AND verify real browser IndexedDB + SW reload in Playwright.      |
| Virtualized grid column count changes across responsive breakpoints | Observe container width with `ResizeObserver` and recompute columns deterministically for grid + arrow navigation. |

## Rollout

1. Implement `003-card-search-and-filters` on branch `feat/003-card-search-and-filters` after `002-card-data-pipeline` is merged to `master`.
2. Verify `pnpm check`, `pnpm build` (≤ 200 KB gzip initial JS), and `pnpm e2e` locally and in CI.
3. Open PR to `master`, verify Cloudflare Pages PR preview against live R2 catalog, and merge.
4. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0006: Hosting on Cloudflare Pages + R2](../../adr/0006-hosting-cloudflare-pages-r2.md)
- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
