# Spec 002: Card data pipeline

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30
- **Milestone:** M1

## Summary

A Node pipeline (`packages/card-data`) that runs daily in GitHub Actions: it pulls upstream data, normalizes it into a versioned `cards.json`, processes images into WebP and publishes everything plus a `manifest.json` to Cloudflare R2.

## Motivation

The card pool changes constantly. Automation keeps the app current without manual work and without hotlinking third-party servers. See [ADR 0005](../../adr/0005-card-data-sources.md).

## User stories

- **US-1:** As a player, I want new cards to appear automatically, so that I can build with the latest pool.
- **US-2:** As a maintainer, I want a failed sync never to break the live site, so that updates are safe.
- **US-3:** As a client app, I want a small manifest to detect updates cheaply.

## Acceptance criteria

- **AC-1.1:** Given upstream changes, when the daily job runs, then a new manifest version is published within 24 h.
- **AC-1.2:** Given no upstream change, when the job runs, then nothing is re-uploaded (idempotent; same hash).
- **AC-2.1:** Given any step fails or validation fails, when the job ends, then the previously published manifest remains unchanged.
- **AC-3.1:** Given a published manifest, when the client fetches it, then it contains `version`, `generatedAt`, `cardCount`, `sha256` and asset URLs.
- **AC-4.1:** Given a card, when normalized, then it matches the `Card` schema and all derived fields (type flags, frame type) are correct per fixtures.
- **AC-5.1:** Given a card with an image, when processed, then WebP files exist in `small` (~168 px wide, resized locally with `sharp` from `full`), `large` (~421 px wide) and `cropped` art variants.
- **AC-6.1:** Given the YGOPRODeck API, when images are fetched, then requests stay under 20 req/s, only `full` and `cropped` sources are downloaded (never `small`), and existing passcodes in `images-index.json` are skipped.
- **AC-7.1:** Given BabelCDB contains Rush Duel, Speed Duel, Skill or anime/custom cards, when the pipeline runs, then those records are excluded, while TCG, OCG and prerelease cards are emitted with their `formatLegality` (`ot`) and `isToken` flag.

## Functional requirements

- **FR-001:** Read BabelCDB (`datas`, `texts`) and decode the `type` bitmask into flags, `isToken`, and a `frameType` (normal, effect, ritual, fusion, synchro, xyz, link, spell, trap, token, pendulum variants). Filter out Rush Duel, Speed Duel, Skill Cards and anime/custom entries; keep TCG, OCG and prerelease records with their `ot`-derived `formatLegality`.
- **FR-002:** Decode `level` into level, rank, link rating and pendulum scales; decode `attribute`, `race` and `setcode` into archetype IDs and names. For Link monsters, decode BabelCDB's `def` bitmask into `linkMarkers` and emit `def: null`. Represent `?` stats (`-2` in BabelCDB) as `'unknown'` and non-applicable stats (Spells, Traps, Link DEF) as `null`.
- **FR-003:** Merge YGOPRODeck metadata (archetype names, image keys) by passcode. Cards missing in the API (e.g. OCG-only or prerelease) must still be emitted using cdb data and a placeholder image key.
- **FR-004:** Parse LFLists into per-format banlist status (`forbidden`, `limited`, `semi-limited`, `unlimited`) for TCG and OCG. Apply banlist status strictly by **printed card name** (resolve `alias` only for alternate artworks where `aliasCard.name === card.name`; cards with a different printed name keep their own independent status).
- **FR-005:** Emit `cards.json` (compact normalized schema) with fields: `id`, `alias`, `name`, `desc`, `typeFlags`, `frameType`, `isToken`, `formatLegality`, `attribute`, `race`, `level`, `rank`, `linkRating`, `linkMarkers`, `pendulumScale`, `atk` (`number | 'unknown' | null`), `def` (`number | 'unknown' | null`), `archetypes`, `banlist` (per format), `image` (keys).
- **FR-006:** Emit `manifest.json` last, after all assets and `images-index.json` are uploaded, so clients never see a partial state.
- **FR-007:** Download only `full` and `cropped` images from YGOPRODeck; use `sharp` to convert to **WebP only** (`large`, `cropped`, and locally downscaled `small`), tracking uploaded passcodes in `images-index.json` in R2 so daily runs avoid full bucket listings and skip existing assets.
- **FR-008:** Pin upstream commit SHAs in the manifest for reproducibility.
- **FR-009:** Run a validation step (schema, counts, no duplicate IDs, sanity thresholds) before publishing.
- **FR-010:** Cache headers and CORS: images immutable and long-lived; `manifest.json` short-lived; R2 bucket CORS configured for the Pages production origin and `*.pages.dev` preview deployments.

## Non-functional requirements

- **NFR-001:** `cards.json` transfer size ≤ 2.5 MB compressed (brotli/gzip), using a compact schema.
- **NFR-002:** Incremental daily runs complete in ≤ 5 minutes; the initial full image backfill is resumable/chunked across runs so it never loses progress or violates rate limits.
- **NFR-003:** Secrets exposed only to the publish step.

## Out of scope

- Card scripts (M5), localized card text (English only for M1), AVIF image output, price data, Rush Duel / Speed Duel / Skill / anime cards.

## Dependencies

- [ADR 0005](../../adr/0005-card-data-sources.md), [ADR 0006](../../adr/0006-hosting-cloudflare-pages-r2.md), [spec 001](../001-project-foundations/spec.md).

## UX notes

- Not user-facing; the client consumes the manifest transparently.

## Open questions

- None (all M1 pipeline decisions resolved).
