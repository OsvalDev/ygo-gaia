# Spec 007: Test hand and probabilities

- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-12-01
- **Milestone:** M3

## Summary

Draw random opening hands from a deck and compute the probability of opening specific cards or groups, using exact hypergeometric math.

## Motivation

Opening-hand consistency is the most requested theorycrafting tool and needs no rules engine.

## User stories

- **US-1:** As a builder, I want to draw 5 cards (going first) or 6 (going second) from my Main Deck.
- **US-2:** As a builder, I want to redraw and see many hands quickly.
- **US-3:** As a theorycrafter, I want the probability of opening at least one starter from a group.

## Acceptance criteria

- **AC-1.1:** Given a Main Deck of N cards, when I draw, then I get 5 distinct deck positions (6 if going second) without replacement.
- **AC-1.2:** Given a seeded random generator, when I draw with the same seed, then the hand is identical (determinism for tests and shared hands).
- **AC-2.1:** Given a hand, when I redraw, then all cards return to the deck and a new hand is drawn.
- **AC-3.1:** Given N=40, K=3, n=5, when computing P(at least 1), then the result equals 1 − C(37,5)/C(40,5) ≈ 0.3375 within 1e-9 tolerance.
- **AC-3.2:** Given K=0, or k greater than min(K, n), when computing, then the result is 0 with no errors; given k ≤ 0, then 1.
- **AC-4.1:** Given groups of cards (e.g. "starters" and "extenders") with minimum counts — including **overlapping groups** where a single card belongs to multiple groups — when computing, then the probability of satisfying all group constraints is exact (partitioning the deck into disjoint subset intersections + exact DP/multivariate hypergeometric, or Monte Carlo above a complexity threshold, labeled as approximate).
- **AC-5.1:** Given the UI, when results are displayed, then they include a text equivalent and are accessible.

## Functional requirements

- **FR-001:** `hypergeometric(N, K, n, k)` and `atLeast(N, K, n, k)` in `deck-core`, numerically stable (use log-factorials or BigInt-free iterative products).
- **FR-002:** Seeded PRNG (e.g. mulberry32) for hand draws, injectable in tests.
- **FR-003:** Hand view: integrated as a lazy-loaded tab/panel inside Deck Editor (`/deck`), showing cards with the shared card component, supporting a synchronized "Going 1st" (`n = 5`) / "Going 2nd" (`n = 6`) toggle (which also controls `n` in probability calculations), mulligan-free redraw, and draw-next-card.
- **FR-004:** Group definition: the user tags cards in the Main Deck into named groups (a card may belong to multiple overlapping groups) with a required minimum count per group. Groups are persisted per deck in IndexedDB (Dexie `version(3)`) and included in JSON backups (backwards-compatible with M2 decks/backups where the field is absent).
- **FR-005:** Probability panel with per-group and combined results (using the synchronized Going 1st / Going 2nd `n`), supporting overlapping groups via disjoint-subset partitioning + exact DP/multivariate hypergeometric automatically up to 6 groups and ≤ 50,000 DP states, or Monte Carlo with 100,000 iterations in a Web Worker with a progress indicator above that threshold (flagged `"approximate"`).
- **FR-006:** Optional batch simulation of a configurable number of hands with a histogram.

## Non-functional requirements

- **NFR-001:** Exact calculations in < 50 ms for decks up to 60 cards and up to 6 groups; Monte Carlo runs in a Web Worker with a progress indicator.
- **NFR-002:** Property tests: probabilities in [0, 1]; monotonic in K; probabilities over all k sum to 1.

## Out of scope

- Playing the hand out (see specs 008, 009).

## Dependencies

- [Spec 004](../004-deck-editor/spec.md).

## UX notes

- Lives as a lazy-loaded tab/panel inside the Deck Editor (`/deck`) rather than a separate top-level route.
- Show hands with the same shared card component as the editor; keep the visual style consistent.

## Open questions

- ~~Should probabilities account for the draw phase (going first has no draw)?~~ **Resolved (2026-12-01):** Yes — a single synchronized Going 1st (`n = 5`) / Going 2nd (`n = 6`) toggle controls both the drawn hand size and `n` in probability calculations.
