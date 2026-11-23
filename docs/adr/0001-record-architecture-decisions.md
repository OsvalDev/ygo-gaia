# ADR 0001: Record architecture decisions

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

The repository is public and doubles as a portfolio. Reviewers and contributors need to understand why choices were made, not only what the code does.

## Decision

Record significant decisions as ADRs in `docs/adr` using the MADR-style [template](0000-template.md). ADRs are immutable once accepted; changes are made by superseding them with a new ADR.

## Consequences

- (+) Transparent, reviewable history of decisions.
- (−) Small writing overhead per decision.

## Alternatives considered

- Decisions only in PR descriptions: hard to find later.
- A single architecture document: loses the history of change.
