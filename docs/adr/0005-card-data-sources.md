# ADR 0005: Card data sources

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-12-03

## Context

We need all cards (including new and OCG-only ones), effects text, images and banlists, kept up to date, with minimal legal exposure.

## Decision

- **BabelCDB** (Project Ignis): authoritative card data (`datas`, `texts`), engine-compatible.
- **LFLists** (Project Ignis): banlists for TCG and OCG.
- **YGOPRODeck API v7**: metadata enrichment and primary image sources. Respect rate limits (about 20 req/s); **download and self-host images**, never hotlink. See [ADR 0013](0013-fallback-image-sources-and-catalog-visibility.md) for the secondary fallback image source (Tokens and Overframe/alt-art variants) and catalog visibility rules.
- **CardScripts** (Project Ignis): only for the engine phase (M5).
- A daily pipeline normalizes everything into a versioned `cards.json` and `manifest.json`.

## Consequences

- (+) Fresh, engine-compatible data at no cost.
- (−) Dependence on community projects; mitigated by pinned upstream commits per build and a validation step.
- (−) **Legal:** card text and art belong to Konami. No source grants a license. Mitigations: non-commercial, takedown policy, replaceable data layer ([LEGAL.md](../../LEGAL.md)).

## Alternatives considered

- Scraping official databases: fragile and legally worse.
- Own card game with original content: fully legal, but not the product desired.
