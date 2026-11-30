# Plan 002: Card data pipeline

- **Spec:** [spec.md](spec.md)
- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-30
- **Last updated:** 2026-11-30

## Technical approach

Build a deterministic, idempotent Node 24 CLI pipeline in `packages/card-data` (`@ygo-gaia/card-data`) that transforms Project Ignis upstream repositories (`BabelCDB` and `LFLists`) plus YGOPRODeck API v7 metadata into a compact, validated `cards.json`, WebP artwork variants, an `images-index.json` tracking file, and an atomic `manifest.json` published to Cloudflare R2.

### Shared domain types in `@ygo-gaia/deck-core`

- `eslint.config.js` forbids `apps/web` from importing `@ygo-gaia/card-data`. To share a single source of truth without duplicating schemas, define the canonical pure TypeScript card and manifest types (`Card`, `CardStat`, `CardTypeFlag`, `FrameType`, `FormatLegality`, `LinkMarker`, `BanlistStatus`, `CardBanlist`, `CardImageKeys`, `CardsPayload`, `CardManifest`) in `packages/deck-core/src/card.ts` and `packages/deck-core/src/manifest.ts`, re-exported from `packages/deck-core/src/index.ts`.
- `@ygo-gaia/card-data` adds `"@ygo-gaia/deck-core": "workspace:*"` as a dependency.

### Upstream ingestion & commit pinning (`FR-001`, `FR-003`, `FR-008`)

- Fetch `ProjectIgnis/BabelCDB` (`cards.cdb` and any supplemental `.cdb` files in the repo) and `ProjectIgnis/LFLists` (`0TCG.lflist.conf`, `1OCG.lflist.conf`) via GitHub archive / raw git clone in a temporary working directory, resolving and recording their exact commit SHAs in `manifest.json`.
- Read `.cdb` SQLite databases (`datas`, `texts`) using Node 24's built-in `node:sqlite` (`DatabaseSync`), avoiding native C++ SQLite addon compilation in CI and local setups.
- Fetch `https://db.ygoprodeck.com/api/v7/cardinfo.php` once per run as a single bulk JSON payload to enrich archetype names and resolve `full` and `cropped` artwork source URLs (never requesting or downloading `small` directly from YGOPRODeck).
- Cards missing from YGOPRODeck (for example, OCG-only or prerelease entries) are still emitted from BabelCDB data with `image: { small: null, large: null, cropped: null }`.

### Bitmask decoding & pool filtering (`FR-001`, `FR-002`, `AC-7.1`)

- Decode `datas.ot` to classify `formatLegality` (`'tcg' | 'ocg' | 'tcg-ocg' | 'prerelease'`) and **exclude** Rush Duel, Speed Duel, Skill Cards, and anime/custom records (`ot` flags outside standard TCG/OCG/prerelease bits, plus Skill card `type` flag).
- Decode `datas.type` bitmask into `typeFlags`, `isToken`, and canonical `frameType` (including Pendulum variants such as `pendulum-normal`, `pendulum-effect`, `pendulum-ritual`, `pendulum-fusion`, `pendulum-synchro`, `pendulum-xyz`).
- Decode `datas.level` bitmask into `level` / `rank` / `linkRating` and left/right `pendulumScale`.
- Decode `datas.attribute`, `datas.race`, and `datas.setcode` (up to four 16-bit archetype IDs mapped via BabelCDB `strings.conf` / YGOPRODeck names).
- Decode `datas.atk` and `datas.def`:
  - `-2` in BabelCDB → `'unknown'` (`?` printed stat).
  - Non-applicable stats (Spells, Traps, Link monster `def`) → `null`.
  - For Link monsters (`type` Link bit set), decode `datas.def` as the 9-bit `linkMarkers` bitmask and emit `def: null`.

### Banlist parser & printed-name rule (`FR-004`)

- Parse Project Ignis LFList files (`0TCG`, `1OCG`) into `forbidden`, `limited`, `semi-limited`, and default `unlimited`.
- Enforce the **printed-name rule**:
  - Banlist lookup and copy limits apply strictly by printed card name.
  - Resolve `alias` only for alternate artworks where `aliasCard.name === card.name`.
  - Cards whose rules text states _"always treated as X"_ with a different printed name (`aliasCard.name !== card.name`) retain their own independent banlist status.

### WebP image processing & chunked backfill (`FR-007`, `AC-5.1`, `AC-6.1`, `NFR-002`)

- Fetch `images-index.json` from R2 at the start of the image step to know which passcodes already have all three WebP variants uploaded, avoiding expensive R2 bucket `ListObjectsV2` Class A calls.
- Download only `full` and `cropped` source images from YGOPRODeck with a token-bucket rate limiter capped at `≤ 15 req/s` (safely under the 20 req/s limit) and exponential backoff on `429`/`5xx`.
- Use `sharp` to convert and resize to **WebP only** (no AVIF):
  - `large`: ~421 px wide WebP from `full`.
  - `small`: ~168 px wide WebP resized locally from `full`.
  - `cropped`: WebP from `cropped`.
- Support `--max-images=<n>` (and workflow input `max_images`) so the initial ~14,000-card backfill can run safely in resumable chunks across runs without hitting timeouts or rate limits, saving updated `images-index.json` progress after batches.

### Validation gate & atomic R2 publish (`FR-006`, `FR-009`, `FR-010`, `AC-1.2`, `AC-2.1`, `NFR-001`)

- Validate the normalized card array with `zod` (schema conformance, unique `id`, non-empty required fields, sanity minimum card count threshold, and compressed `cards.json` brotli/gzip size ≤ 2.5 MB). Any validation failure aborts before touching R2.
- Compute deterministic `sha256` over the serialized `cards.json` payload and compare against the live `manifest.json` in R2: if identical (and no new images were added), skip re-uploading `cards.<version>.json` and `manifest.json` (`AC-1.2`).
- Upload via `@aws-sdk/client-s3` (S3-compatible R2 endpoint):
  - `images/{small,large,cropped}/<id>.webp` with `Cache-Control: public, max-age=31536000, immutable`.
  - `data/cards.<version>.json` with `Cache-Control: public, max-age=31536000, immutable`.
  - `images-index.json` with `Cache-Control: no-cache`.
  - `manifest.json` **last** with `Cache-Control: public, max-age=60, must-revalidate` so clients never observe a partial state.

### Fixtures & scheduled workflow (`NFR-003`)

- Commit ~50 representative fixture cards in `packages/card-data/fixtures/` (sample `.cdb` / JSON inputs and sample `.lflist.conf`, zero real card artwork) covering all frame types, Pendulums, Link markers, `?` stats, Tokens, alternate artwork (`aliasCard.name === card.name`), different-printed-name alias (`aliasCard.name !== card.name`), OCG-only/prerelease cards missing from YGOPRODeck, and excluded Rush/Speed/Skill/anime records.
- Add `.github/workflows/sync-cards.yml` running on a daily `schedule` cron and `workflow_dispatch` (supporting `dry_run` and `max_images` inputs), passing `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, and `CLOUDFLARE_ACCOUNT_ID` only to the publish step.

## Affected modules

| Path                                           | Role                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `packages/deck-core/src/{card.ts,manifest.ts}` | Canonical `Card`, `CardStat`, `CardManifest`, and `CardsPayload` types + unit tests        |
| `packages/deck-core/src/index.ts`              | Public re-exports for `card` and `manifest` modules                                        |
| `packages/card-data/package.json`              | Pipeline dependencies (`@ygo-gaia/deck-core`, `sharp`, `@aws-sdk/client-s3`, `zod`) & CLI  |
| `packages/card-data/src/cdb/`                  | `node:sqlite` reader, `ot` filter, bitmask decoders (`type`, `level`, `linkMarkers`, etc.) |
| `packages/card-data/src/banlist/`              | LFList parser (`0TCG`, `1OCG`) with strict printed-name alias resolution                   |
| `packages/card-data/src/upstream/`             | BabelCDB, LFLists (commit SHA pinning), and YGOPRODeck v7 fetcher + merger                 |
| `packages/card-data/src/images/`               | Rate-limited image downloader, `sharp` WebP converter, and `images-index.json` manager     |
| `packages/card-data/src/publish/`              | `zod` validation gate, size budget check, `sha256` manifest builder, and R2 uploader       |
| `packages/card-data/src/cli.ts`                | CLI entrypoint (`--dry-run`, `--max-images`, `--fixtures`)                                 |
| `packages/card-data/fixtures/`                 | Committed ~50-card test fixtures (no copyrighted artwork)                                  |
| `.github/workflows/sync-cards.yml`             | Daily scheduled + manual card sync workflow with isolated publish secrets                  |

## Data models and types

```ts
export type CardStat = number | 'unknown' | null;

export type FormatLegality = 'tcg' | 'ocg' | 'tcg-ocg' | 'prerelease';

export type BanlistStatus = 'forbidden' | 'limited' | 'semi-limited' | 'unlimited';

export type FrameType =
  | 'normal'
  | 'effect'
  | 'ritual'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'link'
  | 'spell'
  | 'trap'
  | 'token'
  | 'pendulum-normal'
  | 'pendulum-effect'
  | 'pendulum-ritual'
  | 'pendulum-fusion'
  | 'pendulum-synchro'
  | 'pendulum-xyz';

export type LinkMarker = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface Card {
  id: number;
  alias: number | null;
  name: string;
  desc: string;
  typeFlags: string[];
  frameType: FrameType;
  isToken: boolean;
  formatLegality: FormatLegality;
  attribute: string | null;
  race: string | null;
  level: number | null;
  rank: number | null;
  linkRating: number | null;
  linkMarkers: LinkMarker[];
  pendulumScale: number | null;
  atk: CardStat;
  def: CardStat;
  archetypes: string[];
  banlist: {
    tcg: BanlistStatus;
    ocg: BanlistStatus;
  };
  image: {
    small: string | null;
    large: string | null;
    cropped: string | null;
  };
}

export interface CardManifest {
  version: string;
  generatedAt: string;
  cardCount: number;
  sha256: string;
  cardsUrl: string;
  imagesBaseUrl: string;
  upstream: {
    babelCdbSha: string;
    lfListsSha: string;
  };
}

export interface ImagesIndex {
  updatedAt: string;
  passcodes: number[];
}
```

## Interfaces and contracts

### CLI (`@ygo-gaia/card-data`)

- `pnpm --filter @ygo-gaia/card-data sync [--dry-run] [--max-images <n>] [--fixtures] [--out-dir <path>]`
  - `--dry-run`: runs full ingestion, normalization, validation, and manifest generation locally without uploading to R2.
  - `--fixtures`: reads committed fixtures in `packages/card-data/fixtures/` instead of hitting live upstream networks.
  - `--max-images <n>`: caps newly processed passcodes per run for resumable backfill.

### R2 object layout

- `manifest.json` — short-lived cache (`max-age=60, must-revalidate`), written **last**.
- `images-index.json` — list of uploaded passcodes (`no-cache`).
- `data/cards.<version>.json` — immutable compressed-ready `CardsPayload` (`max-age=31536000, immutable`).
- `images/small/<id>.webp`, `images/large/<id>.webp`, `images/cropped/<id>.webp` — immutable WebP artwork (`max-age=31536000, immutable`).

### Environment variables (publish step only)

- `CLOUDFLARE_ACCOUNT_ID`
- `R2_BUCKET`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`

## Test plan

| Acceptance / NFR                                 | Automated verification                                                                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`, `FR-008`                               | Unit/integration test in dry-run mode verifying manifest generation includes `babelCdbSha` and `lfListsSha`                                     |
| `AC-1.2`                                         | Unit test verifying identical `sha256` skips `cards.<version>.json` and `manifest.json` upload calls                                            |
| `AC-2.1`, `FR-009`                               | Unit tests verifying validation failures (duplicate IDs, bad schema, below-threshold count) abort before R2 writes                              |
| `AC-3.1`, `FR-006`                               | Unit test verifying R2 upload order puts `manifest.json` strictly last and includes required manifest fields                                    |
| `AC-4.1`, `FR-001`, `FR-002`, `FR-003`, `FR-004` | Fixture tests covering all frame types, Pendulum scales, Link markers, `?` stats, OCG/prerelease fallback, and printed-name banlist alias rules |
| `AC-5.1`, `FR-007`                               | `sharp` unit test verifying WebP output dimensions (`small` ~168 px, `large` ~421 px, `cropped`) from a synthetic PNG                           |
| `AC-6.1`, `NFR-002`                              | Unit test verifying rate limiter stays `< 20 req/s`, never requests `small`, skips `images-index.json` passcodes, and honors `--max-images`     |
| `AC-7.1`                                         | Fixture test verifying Rush Duel, Speed Duel, Skill Cards, and anime/custom records are excluded                                                |
| `NFR-001`                                        | Validation test measuring compressed `cards.json` size ≤ 2.5 MB (scaled/verified against full schema compactness)                               |
| `NFR-003`                                        | Workflow inspection ensuring R2 secrets appear only on the publish step of `.github/workflows/sync-cards.yml`                                   |

## Risks and mitigations

| Risk                                                              | Mitigation                                                                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Initial ~14,000-image backfill hits GitHub Actions job timeout    | Support `--max-images` + `images-index.json` checkpointing so the backfill completes incrementally across runs.    |
| YGOPRODeck API rate limit (`429`) or transient network errors     | Cap downloader at `≤ 15 req/s`, implement retry with exponential backoff, and fail safely before `manifest.json`.  |
| `sharp` prebuilt binary installation blocked by pnpm build policy | Add `"sharp"` to `allowBuilds` in `pnpm-workspace.yaml` if required and test on Linux CI.                          |
| `cards.json` compressed payload exceeds 2.5 MB                    | Use concise field values, omit redundant defaults where safe, and enforce the compressed byte check in validation. |

## Rollout

1. Implement `packages/deck-core` card/manifest types and `packages/card-data` pipeline + `.github/workflows/sync-cards.yml` on branch `feat/002-card-data-pipeline`.
2. Open PR to `master`, verify all CI checks pass, and merge.
3. Trigger `sync-cards.yml` manually (`workflow_dispatch`) to populate `cards.json`, initial WebP image batches (with `max_images` if needed), and `manifest.json` in R2.
4. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0005: Card data sources](../../adr/0005-card-data-sources.md)
- [ADR 0006: Hosting on Cloudflare Pages + R2](../../adr/0006-hosting-cloudflare-pages-r2.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
