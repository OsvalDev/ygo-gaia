# ADR 0003: Client-only architecture

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

The focus is deck building plus solo/AI play. There is no online PvP, so no authoritative game server is required, and free hosting is a hard requirement.

## Decision

Everything runs in the browser: card data is a static artifact, decks are stored in IndexedDB, and the future rules engine runs in a Web Worker. Cloud sync is optional and deferred (M7).

## Consequences

- (+) Zero server cost, offline-friendly, simple operations.
- (+) Fast interactions with no network round trips.
- (−) No cross-device sync initially; mitigated by import/export and share links.
- (−) Cheat prevention is irrelevant (solo only) but multiplayer would need a redesign.

## Alternatives considered

- Node server running ocgcore: needed only for PvP; costs money and adds ops work.
- Serverless backend for decks: deferred as optional.
