# Spec 003: Card search and filters

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30
- **Milestone:** M1

## Summary

Instant client-side search and filtering over the whole card pool, with a virtualized grid, a card detail view and filters synced to the URL.

## Motivation

Search speed and quality are the heart of a good deck builder.

## User stories

- **US-1:** As a builder, I want to find cards by name or effect text instantly.
- **US-2:** As a builder, I want to combine filters (type, attribute, level, ATK/DEF, archetype, banlist status).
- **US-3:** As a builder, I want to share a filtered view by URL.
- **US-4:** As a keyboard user, I want to navigate results and open details without a mouse.

## Acceptance criteria

- **AC-1.1:** Given the card pool is loaded, when I type a query, then results update in < 50 ms (p95) over about 14,000 cards.
- **AC-1.2:** Given a query with a typo of one character, when searching by name, then relevant cards still appear (fuzzy).
- **AC-2.1:** Given multiple filters, when applied, then results satisfy all of them (AND), while multi-select values within one filter are OR.
- **AC-2.2:** Given ATK or DEF range filters, when applied, then `'unknown'` (`?`) and `null` stats (including Link monster DEF and Spells/Traps) are excluded unless `?` is explicitly included.
- **AC-3.1:** Given active filters, when I copy the URL and open it, then the same view is restored.
- **AC-4.1:** Given the results grid, when I use arrow keys, Enter and Escape, then I can move, open and close the detail panel.
- **AC-5.1:** Given 14,000 results, when scrolling, then only visible items are rendered (virtualized) and scrolling stays at 60 fps.
- **AC-6.1:** Given a previously loaded card pool in IndexedDB and an offline or failing R2 network, when I reload the app, then the app shell loads via Service Worker and search continues working cleanly on the cached dataset (stale-while-revalidate).

## Functional requirements

- **FR-001:** Load cards from IndexedDB with stale-while-revalidate semantics: serve cached data immediately when present, check `manifest.json` in the background, and fall back gracefully to the cached dataset if a network update fails. Provide a recovery reset flow if IndexedDB storage is corrupted.
- **FR-002:** Full-text search (MiniSearch) over name and description with name boosted; prefix and fuzzy matching.
- **FR-003:** Filters: card type and frame, attribute, race, level/rank/link rating, ATK range, DEF range, archetype, banlist status and format legality (`TCG`/`OCG`), pendulum scale.
- **FR-004:** Sort by name, ATK, DEF, level, and relevance.
- **FR-005:** Virtualized responsive grid with lazy-loaded WebP images and a text-only compact list mode.
- **FR-006:** Card detail panel: large image, stats (rendering `'unknown'` as `?` and `null` as not applicable), full text, banlist status, archetypes.
- **FR-007:** Filter state serialized in the URL query string.
- **FR-008:** Empty, loading and error states with accessible announcements (live region).
- **FR-009:** Configure a basic app-shell Service Worker (`vite-plugin-pwa`) so previously loaded builds reload offline without network access.

## Non-functional requirements

- **NFR-001:** Index build is cached and does not block the UI thread more than 50 ms (use a Web Worker if needed).
- **NFR-002:** WCAG 2.2 AA; results count announced to screen readers.
- **NFR-003:** E2E tests in CI serve committed fixtures locally (no live R2/network dependency).

## Out of scope

- Search in languages other than English; saved searches; advanced query syntax (e.g. `atk>=2500`).

## Dependencies

- [Spec 002](../002-card-data-pipeline/spec.md), [ADR 0008](../../adr/0008-state-and-persistence.md), [ADR 0009](../../adr/0009-ui-styling-and-a11y.md).

## UX notes

- Mobile: filters in a bottom sheet. Desktop: persistent sidebar. Card images in the grid use the `small` variant and the detail panel uses `large`.

## Open questions

- None (all M1 search decisions resolved).
