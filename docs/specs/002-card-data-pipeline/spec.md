# Spec 002: Card data pipeline

- **Status:** Draft
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23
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
- **AC-5.1:** Given a card with an image, when processed, then WebP files exist in `small` (about 168 px wide) and `large` (about 421 px wide) plus a `cropped` art variant.
- **AC-6.1:** Given the YGOPRODeck API, when images are fetched, then requests stay under 20 req/s and only missing images are downloaded.

## Functional requirements

- **FR-001:** Read BabelCDB (`datas`, `texts`) and decode the `type` bitmask into flags and a `frameType` (normal, effect, ritual, fusion, synchro, xyz, link, spell, trap, token, pendulum variants).
- **FR-002:** Decode `level` into level, rank, link rating and pendulum scales; decode `attribute`, `race`, link markers and `setcode` into archetype IDs and names.
- **FR-003:** Merge YGOPRODeck metadata (archetype names, image keys) by passcode. Cards missing in the API (e.g. OCG-only) must still be emitted using cdb data and a placeholder image key.
- **FR-004:** Parse LFLists into per-format banlist status (`forbidden`, `limited`, `semi-limited`, `unlimited`) for TCG and OCG.
- **FR-005:** Emit `cards.json` (array of `Card`) with fields: `id`, `alias`, `name`, `desc`, `typeFlags`, `frameType`, `attribute`, `race`, `level`, `rank`, `linkRating`, `linkMarkers`, `pendulumScale`, `atk`, `def`, `archetypes`, `banlist` (per format), `image` (keys).
- **FR-006:** Emit `manifest.json` last, after all assets are uploaded, so clients never see a partial state.
- **FR-007:** Convert images to WebP in two sizes, cached by passcode; skip existing assets.
- **FR-008:** Pin upstream commit SHAs in the manifest for reproducibility.
- **FR-009:** Run a validation step (schema, counts, no duplicate IDs, sanity thresholds) before publishing.
- **FR-010:** Cache headers: images immutable and long-lived; `manifest.json` short-lived.

## Non-functional requirements

- **NFR-001:** `cards.json` ≤ 6 MB uncompressed and ≤ 1.5 MB gzip/brotli.
- **NFR-002:** Total pipeline runtime ≤ 30 minutes on the first run, ≤ 5 minutes incrementally.
- **NFR-003:** Secrets exposed only to the publish step.

## Out of scope

- Card scripts (M5), localized card text, price data.

## Dependencies

- [ADR 0005](../../adr/0005-card-data-sources.md), [ADR 0006](../../adr/0006-hosting-cloudflare-pages-r2.md), [spec 001](../001-project-foundations/spec.md).

## UX notes

- Not user-facing; the client consumes the manifest transparently.

## Open questions

- Which language editions of text are included first (English only)?
- Image processing library (`sharp`) and AVIF in addition to WebP?
- How are prerelease or leaked cards handled (include only what BabelCDB publishes)?
