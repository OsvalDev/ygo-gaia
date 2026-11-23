# ADR 0004: pnpm monorepo

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

The project has a web app, a pure domain library, a Node data pipeline and a future engine wrapper that should be independently testable.

## Decision

Use a **pnpm workspaces** monorepo on Node 24 LTS with `apps/web` and `packages/{deck-core,card-data,engine}`. Dependency boundaries are enforced by lint rules.

## Consequences

- (+) Clear module boundaries, shared tooling, fast installs with strict dependency resolution.
- (−) Slightly more setup than a single package.

## Alternatives considered

- Single package: boundaries become conventions only.
- Nx or Turborepo: possible later for caching; not needed at this size.
