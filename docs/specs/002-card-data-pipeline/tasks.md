# Tasks 002: Card data pipeline

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-11-30

| ID    | Task                                                                                                                                                                              | Covers                                 | Estimate | Status |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | -------- | ------ |
| T-001 | Add canonical `Card`, `CardStat`, `CardManifest`, and `ImagesIndex` types + unit tests in `packages/deck-core` (keeping ≥ 90% coverage)                                           | FR-005, AC-3.1, AC-4.1                 | S        | [x]    |
| T-002 | Configure `packages/card-data` dependencies (`@ygo-gaia/deck-core`, `sharp`, `@aws-sdk/client-s3`, `zod`), `pnpm-workspace.yaml` `allowBuilds`, and ~50-card committed fixtures   | FR-001, AC-4.1, AC-7.1                 | M        | [x]    |
| T-003 | Implement BabelCDB SQLite reader (`node:sqlite`), `ot` pool filter (exclude Rush/Speed/Skill/anime, emit `formatLegality` + `isToken`), and bitmask decoders + unit tests         | FR-001, FR-002, AC-4.1, AC-7.1         | M        | [ ]    |
| T-004 | Implement LFLists parser (`0TCG`, `1OCG`) enforcing the strict printed-name banlist rule (`aliasCard.name === card.name` only) + unit tests                                       | FR-004, AC-4.1                         | S        | [ ]    |
| T-005 | Implement upstream fetcher (BabelCDB + LFLists with commit SHA pinning + YGOPRODeck API v7 metadata merger preserving OCG/prerelease cards) + mocked unit tests                   | FR-003, FR-008, AC-1.1                 | M        | [ ]    |
| T-006 | Implement rate-limited (< 20 req/s) WebP image processor (`sharp`: `large`, `cropped`, locally resized `small`) with `images-index.json` skipping and `--max-images` + unit tests | FR-007, AC-5.1, AC-6.1, NFR-002        | M        | [ ]    |
| T-007 | Implement `zod` validation gate (schema, unique IDs, sanity thresholds, compressed `cards.json` ≤ 2.5 MB budget) and deterministic `sha256` manifest builder + unit tests         | FR-005, FR-009, AC-2.1, NFR-001        | S        | [ ]    |
| T-008 | Implement atomic R2 publisher (`@aws-sdk/client-s3`, idempotent `sha256` check, cache headers, `manifest.json` last) + CLI (`--dry-run`, `--max-images`, `--fixtures`) + tests    | FR-006, FR-010, AC-1.2, AC-2.1, AC-3.1 | M        | [ ]    |
| T-009 | Add `.github/workflows/sync-cards.yml` (daily cron + `workflow_dispatch`, secrets scoped strictly to publish step) and verify `pnpm check` + `--fixtures --dry-run`               | AC-1.1, NFR-003                        | S        | [ ]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
