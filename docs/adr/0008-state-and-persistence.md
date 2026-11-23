# ADR 0008: State and persistence

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

The app needs lightweight UI state, durable local storage for decks and a cached card database of about 14,000 cards with instant search.

## Decision

- **Zustand** for client state (deck editor, filters).
- **Dexie (IndexedDB)** for decks and cached card data, keyed by manifest version.
- **MiniSearch** for in-memory full-text search, built in a Web Worker if the budget requires.

## Consequences

- (+) Small, testable, no backend.
- (−) Data is per-browser; mitigated by import/export and later optional sync.
- (−) Search index build time; mitigated by caching and a worker.

## Alternatives considered

- Redux Toolkit: heavier than needed.
- sql.js on `cards.cdb`: larger payload and more complex than JSON plus MiniSearch.
- localStorage: too small and synchronous.
