# ADR 0013: Fallback image sources and catalog visibility

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-12-02
- **Last updated:** 2026-12-03

## Context

`BabelCDB` (Project Ignis) is the authoritative card catalog (`datas`, `texts`), while [ADR 0005](0005-card-data-sources.md) selected YGOPRODeck API v7 as the primary image source. In practice, YGOPRODeck does not index:

1. **Tokens** (`isToken === true`), which use Project Ignis / EDOPro internal IDs.
2. **Overframe / alternate-art variants** (`alias !== null`) that have not yet been added to YGOPRODeck `card_images[]`.

This leaves those entries without artwork in R2, cluttering `/cards` search results with placeholder tiles while still needing token artwork inside `/duel` and `/sandbox`, and without a dedicated view to audit total image coverage across the entire `BabelCDB` catalog.

## Decision

1. **Secondary community image fallback by direct `BabelCDB` `id`:**
   - Keep YGOPRODeck API v7 as the **primary** image source in `Sync Cards`.
   - For any `BabelCDB` `id` missing from YGOPRODeck (including Tokens and Overframe/alt-art variants), `packages/card-data` fetches **only that individual image** by direct `id` through the existing `RateLimiter` across an ordered list of templates (`FALLBACK_IMAGE_URL_TEMPLATES`), never downloading multi-GB bulk packs.
   - Default fallback order in `.github/workflows/sync-cards.yml` (overridable via GitHub Repository Variable `vars.FALLBACK_IMAGE_URL_TEMPLATES`):
     1. `https://cdn.233.momobako.com/ygoimg/en/{id}.webp` (English WebP — covers missing Tokens and alt-art/overframe variants)
     2. `https://cdn.233.momobako.com/ygoimg/jp/{id}.webp` (Japanese WebP — covers newly added OCG-only/overframe cards without EN artwork yet)
   - Every downloaded fallback image MUST be normalized with `sharp` into `small` (168 px WebP) and `large` (421 px WebP), uploaded to R2, and recorded in `images-index.json`, keeping `cropped: null` whenever no dedicated cropped URL exists.
2. **Card Search (`/cards`) visibility rules:**
   - **Tokens (`isToken === true`):** MUST NOT appear in `/cards` search results. Their images MUST still be synced and retained in R2 so `/duel` and `/sandbox` can render summoned tokens with artwork.
   - **Overframe / alternate-art variants (`alias !== null`) without an image (`image.small === null`):**
     - If the base/normal card (`card.alias`) exists in the catalog and **has an image**, the imageless variant MUST be omitted completely from `/cards` (not even shown as a placeholder).
     - If no base/normal card with an image exists, the variant MUST remain visible in `/cards` with a placeholder so the card remains discoverable.
3. **Catalog & Image Audit section (e.g., `/audit`):**
   - Provide a dedicated audit view separate from `/cards` that displays overall image-sync progress (total cards, tokens, variants, covered vs. missing) and lists **100% of catalog entries** (normal cards, Overframe/alt-art variants, and tokens) with filters for missing artwork.

## Consequences

- (+) Keeps daily `Sync Cards` incremental and lightweight while closing the Token and Overframe artwork gap.
- (+) `/cards` stays clean and focused on playable, artwork-backed cards without hiding unique cards that have no normal-art fallback.
- (+) Maintainers get a clear audit view of every missing token and variant image in R2.
- (−) Community `pics` mirrors can change URLs or go offline; mitigated by keeping the fallback URL configurable and optional, with YGOPRODeck remaining the primary source.

## Alternatives considered

- **Replacing YGOPRODeck with a bulk community HD pack:** Rejected due to repository/archive size (several GBs), GitHub Actions limits, and higher upstream churn.
- **Mapping Overframe variants to `alias` artwork in `/cards`:** Rejected as the primary strategy because users want real Overframe artwork when available and clean deduplication when missing.
- **Deriving `cropped` via fixed-ratio `sharp.extract()` on fallback images:** Rejected because Overframe, Pendulum, and Token card frames have different art-box proportions, producing misaligned crops, and `apps/web` currently renders only `small` and `large`.
