# Coding standards

**Last updated:** 2026-11-23

## Language

- TypeScript `strict`, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. No `any`; use `unknown` and narrowing.
- Prefer immutable data and pure functions, especially in `deck-core`.
- **Named exports only** (no default exports) for greppability and refactor safety.

## Naming

- Files: `kebab-case.ts`; React components: `PascalCase.tsx`.
- Types and components `PascalCase`; functions and variables `camelCase`; constants `SCREAMING_SNAKE_CASE` only for true constants.
- Booleans start with `is`, `has`, `can`.

## Structure

- Feature-based: `apps/web/src/features/<feature>/{components,hooks,state,index.ts}`. Each feature exposes a public API through `index.ts`; cross-feature imports use only that API.
- Shared UI in `apps/web/src/components`. Shared types live in `deck-core` or a types package.
- Tests live next to the code: `foo.ts` / `foo.test.ts`. e2e tests in `apps/web/e2e`.

## Imports

Order: node built-ins, external packages, workspace packages, internal absolute, relative. Enforced by ESLint. No circular dependencies.

## Errors

- Domain functions return typed results (`Result<T, E>` or discriminated unions) instead of throwing for expected failures (e.g. invalid import).
- Throw only for programmer errors. UI surfaces errors with accessible, human-readable messages.

## React

- Function components and hooks only. Keep components small and presentational; put logic in hooks or `deck-core`.
- Memoize only with evidence from profiling.
- Never use `dangerouslySetInnerHTML`; render card text as text.

## Commits and reviews

Conventional Commits; small PRs linked to spec and task IDs. See [CONTRIBUTING](../../CONTRIBUTING.md).
