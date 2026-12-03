# Tasks 011: Fallback image sources and catalog audit

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-12-03

| ID    | Task                                                                                                                                                                                             | Covers                           | Estimate | Status |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | -------- | ------ |
| T-001 | Extend `packages/card-data` (`merger.ts`, `processor.ts`, `cli.ts`) to support ordered `FALLBACK_IMAGE_URL_TEMPLATES` via `RateLimiter` with `small`/`large` WebP & `cropped: null` + unit tests | FR-001, FR-002, AC-1.1, NFR-001  | M        | [x]    |
| T-002 | Configure `FALLBACK_IMAGE_URL_TEMPLATES` default (`cdn.233.momobako.com` EN → JP, overridable via `vars.FALLBACK_IMAGE_URL_TEMPLATES`) in `.github/workflows/sync-cards.yml`                     | FR-001, AC-1.1                   | S        | [x]    |
| T-003 | Add `filterSearchVisibleCards` in `apps/web/src/features/card-search/filters.ts`, wire into `CardSearchPage.tsx` (without removing Tokens from IndexedDB), and add unit tests                    | FR-003, AC-2.1..AC-2.3           | S        | [x]    |
| T-004 | Build pure audit classification, counts, and filter helpers in `apps/web/src/features/audit/metrics.ts` + unit tests                                                                             | FR-004, AC-3.1                   | S        | [x]    |
| T-005 | Build accessible `AuditPage` (`apps/web/src/features/audit/AuditPage.tsx`) displaying overall/category coverage, filter controls, search, and variant status badges + component tests            | FR-004, AC-3.1, NFR-002          | M        | [x]    |
| T-006 | Wire lazy `/audit` route in `apps/web/src/App.tsx` and subtle footer link in `apps/web/src/components/AppShell.tsx`; verify initial JS ≤ 200 KB gzip                                             | FR-004, NFR-002                  | S        | [x]    |
| T-007 | Add Playwright E2E + `@axe-core/playwright` coverage (`apps/web/e2e/`) verifying `/cards` visibility rules, `/audit` filters/metrics, and `0` axe violations                                     | AC-2.1..AC-3.1, NFR-002          | M        | [x]    |
| T-008 | Run `pnpm check`, `pnpm build`, and `pnpm e2e`, verify dry-run fixture sync, and mark Spec 011 `Implemented`                                                                                     | AC-1.1..AC-3.1, NFR-001..NFR-002 | S        | [x]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
