# ADR 0010: Testing tooling

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

We need fast unit feedback, realistic UI tests and automated accessibility checks.

## Decision

**Vitest** (with fast-check) and **Testing Library** for unit and component tests; **Playwright** with **@axe-core/playwright** for e2e and accessibility.

## Consequences

- (+) Native Vite integration, real-browser coverage, a11y in CI.
- (−) E2E runtime in CI; mitigated by a small, stable flow set and caching.

## Alternatives considered

- Jest: slower setup with Vite and ESM.
- Cypress: heavier, weaker multi-browser support in the free tier.
