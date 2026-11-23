# ADR 0007: AGPL-3.0 license

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

ocgcore and CardScripts (needed for M5) are licensed AGPL-3.0. Shipping them in or alongside the app obliges us to provide corresponding source under a compatible license.

## Decision

License the project under **AGPL-3.0**. Card data and artwork are third-party and explicitly excluded ([LEGAL.md](../../LEGAL.md)).

## Consequences

- (+) Compliant with upstream; consistent from day one.
- (−) Forks and network use must also publish source; discourages closed-source reuse (acceptable).

## Alternatives considered

- MIT: simpler, but incompatible with distributing the AGPL engine in the same work.
