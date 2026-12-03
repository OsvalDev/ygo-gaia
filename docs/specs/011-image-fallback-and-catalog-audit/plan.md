# Plan 011: Fallback image sources and catalog audit

- **Spec:** [spec.md](spec.md)
- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-12-03
- **Last updated:** 2026-12-03

## Technical approach

Implement the three coordinated parts of [Spec 011](spec.md) and [ADR 0013](../../adr/0013-fallback-image-sources-and-catalog-visibility.md) without breaking incremental sync performance, existing `/cards` search latency, or the ≤ 200 KB gzip initial JS budget:

1. **Ordered community fallback image fetching (`packages/card-data` + `.github/workflows/sync-cards.yml`):**
   - Keep YGOPRODeck API v7 as the primary image source.
   - Extend `packages/card-data/src/cli.ts` to read `--fallback-image-templates` / `FALLBACK_IMAGE_URL_TEMPLATES` (comma-separated URL templates containing `{id}`).
   - Configure `.github/workflows/sync-cards.yml` to pass `FALLBACK_IMAGE_URL_TEMPLATES` defaulting to:
     1. `https://cdn.233.momobako.com/ygoimg/en/{id}.webp`
     2. `https://cdn.233.momobako.com/ygoimg/jp/{id}.webp`
        and overridable via GitHub Repository Variable `${{ vars.FALLBACK_IMAGE_URL_TEMPLATES }}`.
   - Extend `ImageSourceUrls` in `packages/card-data/src/upstream/merger.ts` so every `BabelCDB` card absent from YGOPRODeck receives ordered `fallbackFullUrls` (interpolating `{id}`), while cards already present in YGOPRODeck also fall back across `fallbackFullUrls` if their primary YGOPRODeck URL returns `404`.
   - Update `processMissingImages` in `packages/card-data/src/images/processor.ts` to iterate through `[primaryUrl, ...fallbackFullUrls]` through the existing `RateLimiter` (`< 20 req/s`, preventing CDN timeouts/throttling). When a fallback URL succeeds, convert via `convertCardImages(fullBuffer, null)` into `small` (168 px WebP) and `large` (421 px WebP), keeping `cropped: null`.
   - Track/resolve `CardImageKeys` accurately in `merger.ts` (`resolveImageKeys`) so fallback-backed Tokens and Overframe variants receive `small` and `large` R2 keys with `cropped: null` once recorded in `images-index.json` (and without overwriting primary YGOPRODeck `cropped` keys).

2. **`/cards` search visibility filtering (`apps/web/src/features/card-search/`):**
   - Preserve 100% of the catalog (including Tokens and imageless Overframe/alt-art variants) in IndexedDB and `useCardSearchStore.cards` so `/deck`, `/sandbox`, `/duel`, and `/audit` have complete card metadata.
   - Add a pure helper `filterSearchVisibleCards(cards: ReadonlyArray<Card>): Card[]` in `apps/web/src/features/card-search/filters.ts`:
     - Exclude all entries where `card.isToken === true`.
     - For variants where `card.alias !== null && card.image.small === null`, check whether `cardsById.get(card.alias)?.image.small !== null`. If the base/normal card has an image, omit the imageless variant completely; otherwise keep it visible with a placeholder.
   - Apply `filterSearchVisibleCards` inside `CardSearchPage.tsx` (both before indexing in `search.worker.ts` and before running `applyCardFiltersAndSort`), keeping all Token and redundant-variant exclusions automatic and testable without touching MiniSearch logic.

3. **Lazy-loaded `/audit` catalog audit route (`apps/web/src/features/audit/`):**
   - Create `apps/web/src/features/audit/` with:
     - `metrics.ts`: pure `computeCatalogAuditSummary(cards)` and `filterAuditEntries(cards, filter, query)` functions classifying every catalog entry into `'card' | 'variant' | 'token'` and computing total, covered (`small !== null`), missing (`small === null`), and `cropped`-missing counts.
     - `AuditPage.tsx`: lazy-loaded page using `loadCardCatalog` / `useCardSearchStore` showing summary cards/bars, status filter controls (`all`, `missing-image`, `tokens`, `variants`), passcode/name search input, and a paginated/virtualized accessible table/grid displaying `id`, `alias`, category badge (`Card`, `Variant`, `Token`), and per-variant status (`small`, `large`, `cropped`).
   - Register `/audit` via `React.lazy` in `apps/web/src/App.tsx` and add a subtle `Catalog Audit` link in `apps/web/src/components/AppShell.tsx` footer (preserving primary nav clutter-free).

## Affected modules

| Path                                                   | Role                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `.github/workflows/sync-cards.yml`                     | Pass `FALLBACK_IMAGE_URL_TEMPLATES` env defaulting to `cdn.233.momobako.com` EN → JP          |
| `packages/card-data/src/cli.ts`                        | Parse `--fallback-image-templates` / `FALLBACK_IMAGE_URL_TEMPLATES` and pass to pipeline      |
| `packages/card-data/src/upstream/merger.ts`            | Populate `fallbackFullUrls` for missing/404 `BabelCDB` IDs and resolve `small`/`large`        |
| `packages/card-data/src/images/processor.ts`           | Rate-limited fallback fetch loop on `404`, WebP conversion (`small`/`large`, `cropped: null`) |
| `apps/web/src/features/card-search/filters.ts`         | Pure `filterSearchVisibleCards(cards)` hiding Tokens and redundant imageless variants         |
| `apps/web/src/features/card-search/CardSearchPage.tsx` | Filter `/cards` display & worker index via `filterSearchVisibleCards`                         |
| `apps/web/src/features/audit/*`                        | Pure audit summary/filter helpers + accessible `AuditPage` (`metrics.ts`, `AuditPage.tsx`)    |
| `apps/web/src/App.tsx`, `components/AppShell.tsx`      | Lazy `/audit` route and subtle footer link                                                    |
| `apps/web/e2e/audit.spec.ts` (and `search.spec.ts`)    | Playwright + `@axe-core/playwright` verification for `/cards` visibility and `/audit`         |

## Data models and types

```ts
// packages/card-data/src/upstream/merger.ts
export interface ImageSourceUrls {
  fullUrl: string | null;
  croppedUrl: string | null;
  fallbackFullUrls?: ReadonlyArray<string>;
}

// apps/web/src/features/audit/metrics.ts
export type AuditCategory = 'card' | 'variant' | 'token';
export type AuditFilterKind = 'all' | 'missing-image' | 'tokens' | 'variants';

export interface AuditCategoryCounts {
  total: number;
  withImage: number;
  missingImage: number;
}

export interface CatalogAuditSummary {
  overall: AuditCategoryCounts;
  cards: AuditCategoryCounts;
  variants: AuditCategoryCounts;
  tokens: AuditCategoryCounts;
  missingCropped: number;
}
```

## Interfaces and contracts

- `parseFallbackTemplates(raw: string | undefined): string[]`: splits comma-separated templates, validates non-empty strings containing `{id}`, and interpolates `template.replaceAll('{id}', String(passcode))`.
- `filterSearchVisibleCards(cards: ReadonlyArray<Card>): Card[]`: deterministic pure function; preserves relative order and excludes `isToken` entries plus `alias !== null && image.small === null` entries whose `alias` card has `image.small !== null`.
- `computeCatalogAuditSummary(cards: ReadonlyArray<Card>): CatalogAuditSummary`: classifies each card once (`isToken ? 'token' : alias !== null ? 'variant' : 'card'`) so category totals sum to `overall.total`.

## Test plan

| Acceptance / NFR    | Automated verification                                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`, `NFR-001` | Unit tests in `merger.test.ts` and `processor.test.ts` verifying primary-first + ordered EN → JP fallback only on missing/404 IDs, rate limiting, and `cropped: null`              |
| `AC-2.1`            | Unit tests in `filters.test.ts` + E2E verifying `isToken === true` cards never render on `/cards` while remaining in IndexedDB for `/duel` & `/sandbox`                            |
| `AC-2.2`, `AC-2.3`  | Unit tests in `filters.test.ts` covering imageless `alias !== null` variants omitted when `alias` has artwork and shown with placeholder when `alias` lacks artwork                |
| `AC-3.1`            | Unit tests in `metrics.test.ts` + component tests for `AuditPage` verifying category breakdown, filter tabs (`all`, `missing-image`, `tokens`, `variants`), and per-variant badges |
| `NFR-002`           | `pnpm build` verifying initial JS remains ≤ 200 KB gzip (lazy `/audit` chunk) + `@axe-core/playwright` check on `/audit` reporting `0` violations                                  |

## Risks and mitigations

| Risk                                                              | Mitigation                                                                                                                                                             |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cdn.233.momobako.com` throttles or times out under concurrency   | Strictly route all primary and fallback downloads through `RateLimiter` (`< 20 req/s`) with retry/backoff on 429/5xx                                                   |
| Community mirror URL changes or goes offline                      | Configurable via `vars.FALLBACK_IMAGE_URL_TEMPLATES` in GitHub Actions without code changes; failures only skip missing fallback artwork without breaking primary sync |
| Backfilling thousands of missing tokens/variants hits 30m CI cap  | Existing `--max-images` cap (default `400` per run) incrementally backfills missing assets across scheduled runs                                                       |
| Marking `cropped: null` on fallback cards confuses `/audit` users | Explicitly distinguish `small`/`large` coverage from `cropped` status in `AuditPage` and document in `Spec 011`                                                        |

## Rollout

1. Extend `packages/card-data` (`cli.ts`, `merger.ts`, `processor.ts`) and `.github/workflows/sync-cards.yml` (`T-001`, `T-002`).
2. Add `filterSearchVisibleCards` and update `CardSearchPage` + tests (`T-003`).
3. Build pure audit metrics/filters, `AuditPage`, lazy `/audit` route, and footer link (`T-004`–`T-006`).
4. Add Playwright + `@axe-core/playwright` E2E tests (`T-007`), run `pnpm check`, `pnpm build`, and `pnpm e2e`, and mark Spec 011 `Implemented` (`T-008`).

## ADRs

- [ADR 0005: Card data sources](../../adr/0005-card-data-sources.md)
- [ADR 0013: Fallback image sources and catalog visibility](../../adr/0013-fallback-image-sources-and-catalog-visibility.md)
