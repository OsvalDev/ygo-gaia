# Testing strategy

**Last updated:** 2026-11-23

## Layers

| Layer          | Tool                                                | Scope                                                          | Target                             |
| -------------- | --------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------- |
| Unit           | Vitest                                              | `deck-core` (validation, codecs, math), `card-data` transforms | ≥ 90% line coverage in `deck-core` |
| Property-based | Vitest + fast-check                                 | Codec round-trips, probability invariants                      | Key invariants per spec            |
| Component      | Vitest + Testing Library                            | Feature components and hooks, user-centric queries             | Critical UI behaviors              |
| E2E            | Playwright                                          | Core flows: search → add → validate → export                   | A small, stable set                |
| Accessibility  | @axe-core/playwright + keyboard tests               | Every page and the deck editor flow                            | Zero serious/critical violations   |
| Performance    | Vitest benchmarks, bundle-size check, Lighthouse CI | Search time, bundle budget                                     | Constitution budgets               |

## Principles

- Every acceptance criterion (`AC-x.y`) maps to at least one test; name tests with the AC ID.
- Test behavior, not implementation. Prefer real objects over mocks; mock only network boundaries.
- Deterministic: seed randomness (test hands, Monte Carlo).

## Fixtures

A small committed sample (about 50 cards) in `packages/card-data/fixtures/` as cdb and normalized JSON, covering each card type, aliases, Pendulum, Link and banlist statuses. No real artwork is committed; tests use placeholder images.

## CI gates

Lint, typecheck, unit with coverage, component, build with bundle-size check, e2e and a11y. All required for merge. See [ci-cd](ci-cd.md).
