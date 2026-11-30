# Tasks 003: Card search and filters

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-11-30

| ID    | Task                                                                                                                                                                                                  | Covers                                         | Estimate | Status |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------- | ------ |
| T-001 | Install `apps/web` M1 dependencies (`dexie`, `minisearch`, `zustand`, `@tanstack/react-virtual`, `@radix-ui/react-dialog`, `vite-plugin-pwa`) and verify peer resolution                              | FR-001, FR-002, FR-005, FR-009                 | S        | [x]    |
| T-002 | Implement Dexie v1 database (`apps/web/src/lib/db.ts`) and stale-while-revalidate loader (`manifest.json` check, `sha256` verify, offline fallback, corruption reset) + tests                         | FR-001, AC-6.1                                 | M        | [x]    |
| T-003 | Implement pure filter engine (`AND`/`OR`, ATK/DEF range + `?`/`null` rules), sorting, and URL query-string serializer/parser + unit tests                                                             | FR-003, FR-004, FR-007, AC-2.1, AC-2.2, AC-3.1 | M        | [x]    |
| T-004 | Implement MiniSearch Web Worker (`search.worker.ts`) and client bridge + 14,000-card `< 50 ms` p95 & 1-char typo unit/benchmark tests                                                                 | FR-002, AC-1.1, AC-1.2, NFR-001                | M        | [x]    |
| T-005 | Implement Zustand catalog/filter store synced bidirectionally with React Router `useSearchParams` + unit tests                                                                                        | FR-007, AC-3.1                                 | S        | [x]    |
| T-006 | Build responsive filter sidebar (desktop) and Radix UI bottom sheet (mobile) with sort controls, view toggle (grid/list), and clear-filters action + component tests                                  | FR-003, FR-004, FR-005                         | M        | [x]    |
| T-007 | Build virtualized card results grid/list (`@tanstack/react-virtual`) with lazy `small` WebP, roving `tabIndex` keyboard nav, and `aria-live` status region + tests                                    | FR-005, FR-008, AC-4.1, AC-5.1, NFR-002        | M        | [x]    |
| T-008 | Build accessible card detail panel (Radix UI `Dialog`) showing `large` art, stats (`?` vs `—`), Link markers, Pendulum scale, full text, banlist, archetypes + tests                                  | FR-006, AC-4.1, NFR-002                        | M        | [x]    |
| T-009 | Configure `vite-plugin-pwa` app-shell Service Worker, wire lazy catalog route into `apps/web` shell, and verify CSP + ≤ 200 KB gzip initial JS budget                                                 | FR-009, AC-6.1                                 | S        | [x]    |
| T-010 | Add fixture-backed Playwright E2E + `@axe-core/playwright` suite (`card-search.spec.ts`) covering filters, URL restore, keyboard nav, offline reload; run full `pnpm check`, `pnpm build`, `pnpm e2e` | AC-1.1..AC-6.1, NFR-002, NFR-003               | M        | [ ]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
