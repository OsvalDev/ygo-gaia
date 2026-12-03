# Spec 011: Fallback image sources and catalog audit

- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-12-02
- **Last updated:** 2026-12-03
- **Milestone:** Post-M5

## Summary

Extend the card-data pipeline to fetch missing Token and Overframe/alternate-art images on demand by direct `BabelCDB` `id` from an ordered community image fallback chain (`cdn.233.momobako.com` EN → JP, overridable via `FALLBACK_IMAGE_URL_TEMPLATES`), refine `/cards` search visibility so Tokens and redundant imageless Overframe variants are hidden cleanly, and add a dedicated `/audit` view to inspect image-sync progress across 100% of the catalog.

## Motivation

`BabelCDB` includes Tokens and Overframe/alternate-art variants whose passcodes are absent from YGOPRODeck API v7 ([ADR 0005](../../adr/0005-card-data-sources.md)). Users need clean `/cards` search results without broken/redundant placeholders, Token artwork available during `/duel` and `/sandbox`, and an audit view to track every remaining missing image ([ADR 0013](../../adr/0013-fallback-image-sources-and-catalog-visibility.md)).

## User stories

- **US-1:** As a deck builder using `/cards`, I want Tokens and redundant imageless Overframe variants hidden so search results show clean, playable cards.
- **US-2:** As a deck builder, if an Overframe/alt-art card has no normal-art version with an image, I still want to see that card (with a placeholder) in `/cards` so I can find and add it to my deck.
- **US-3:** As a maintainer, I want `Sync Cards` to fetch missing Token and Overframe images by direct `id` from a secondary community `pics` source and convert them to WebP (`small`, `large`, `cropped`).
- **US-4:** As a maintainer, I want a dedicated `/audit` section showing overall image coverage and listing all cards, variants, and tokens so I can audit what is still missing.

## Acceptance criteria

- **AC-1.1:** Given a `BabelCDB` card (`id`) missing from YGOPRODeck, when `Sync Cards` runs with `FALLBACK_IMAGE_URL_TEMPLATES` (`https://cdn.233.momobako.com/ygoimg/en/{id}.webp`, then `https://cdn.233.momobako.com/ygoimg/jp/{id}.webp`), then only that missing `id` is fetched through the `RateLimiter`, converted to WebP (`small` and `large`, with `cropped: null`), uploaded to R2, and recorded in `images-index.json`.
- **AC-2.1:** Given `isToken === true`, when browsing `/cards`, then Tokens never appear in `/cards` results, while their artwork remains available in R2 and renders in `/duel` and `/sandbox`.
- **AC-2.2:** Given a same-name alternate-art/overframe variant (`alias !== null` with `aliasCard.name === card.name`) and `image.small === null`, when its `alias` card exists in the catalog with `image.small !== null`, then the imageless variant does not appear in `/cards` (not even as a placeholder).
- **AC-2.3:** Given a same-name variant (`alias !== null`) and `image.small === null` with no `alias` card having `image.small !== null` (or a different-name `alias` card such as _Harpie Lady 1_), then the card remains visible in `/cards` with a placeholder.
- **AC-3.1:** Given the `/audit` route, when opened, then it displays sync coverage counts/progress (total, with image, missing image, broken down by normal cards, variants, and tokens) and allows browsing/filtering 100% of catalog entries including Tokens and Overframe variants.

## Functional requirements

- **FR-001:** `packages/card-data` MUST support an ordered list of secondary image URL templates (`FALLBACK_IMAGE_URL_TEMPLATES`, defaulting in `.github/workflows/sync-cards.yml` to `https://cdn.233.momobako.com/ygoimg/en/{id}.webp,https://cdn.233.momobako.com/ygoimg/jp/{id}.webp` and overridable via `vars.FALLBACK_IMAGE_URL_TEMPLATES`), queried rate-limited only for `BabelCDB` passcodes missing from YGOPRODeck or returning 404.
- **FR-002:** `packages/card-data` MUST normalize fallback images via `sharp` into `small` (168px WebP) and `large` (421px WebP), leaving `cropped: null` when no dedicated cropped source URL exists.
- **FR-003:** `/cards` filtering MUST exclude `isToken === true` and MUST exclude imageless same-name `alias !== null` variants (`aliasCard.name === card.name`) whenever the referenced `alias` card has `image.small !== null`, without excluding different-name cards that share a rule `alias` or removing Tokens from IndexedDB.
- **FR-004:** The web app MUST expose a dedicated `/audit` route (lazy-loaded) showing overall image coverage metrics and a virtualized list/grid of all catalog entries (cards, variants, tokens) filterable by status (`all`, `missing-image`, `tokens`, `variants`).

## Non-functional requirements

- **NFR-001:** Fallback fetching MUST respect rate limits and MUST NOT download bulk archives; only missing passcodes are requested.
- **NFR-002:** `/audit` MUST be lazy-loaded so the initial JS bundle stays within the 200 KB gzip budget and MUST pass `@axe-core/playwright` WCAG 2.2 AA checks.

## Out of scope

- Building a custom artwork uploader UI in the browser.
- Hosting bulk community image packs in the git repository.

## Dependencies

- [ADR 0005: Card data sources](../../adr/0005-card-data-sources.md)
- [ADR 0013: Fallback image sources and catalog visibility](../../adr/0013-fallback-image-sources-and-catalog-visibility.md)
- [Spec 002: Card data pipeline](../002-card-data-pipeline/spec.md)
- [Spec 003: Card search and filters](../003-card-search-and-filters/spec.md)

## UX notes

- `/audit` should be reachable from a subtle footer/nav link or secondary route without cluttering primary duel/deck navigation.
- Each `/audit` row/card should display passcode `id`, `alias` (if any), category badge (`Card`, `Variant`, `Token`), and which image variants (`small`, `large`, `cropped`) are present or missing.

## Open questions

- None (all decisions resolved in [ADR 0013](../../adr/0013-fallback-image-sources-and-catalog-visibility.md)).
