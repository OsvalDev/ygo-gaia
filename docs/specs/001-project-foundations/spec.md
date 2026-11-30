# Spec 001: Project foundations

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30
- **Milestone:** M0

## Summary

Set up the monorepo, tooling, quality gates, CI and a deployed hello-world so every later spec starts on a solid, enforced baseline.

## Motivation

The [constitution](../../constitution.md) requires strict typing, tests, accessibility and budgets. These must be enforced from the first commit, which also demonstrates engineering practice for the portfolio.

## User stories

- **US-1:** As a contributor, I want a one-command setup and checks, so that I can contribute quickly.
- **US-2:** As a maintainer, I want CI to block non-compliant PRs, so that quality stays high.
- **US-3:** As a visitor, I want the app available at a public URL, so that I can try it.

## Acceptance criteria

- **AC-1.1:** Given a fresh clone with Node 24 and pnpm, when I run `pnpm install && pnpm check`, then lint, typecheck and tests pass.
- **AC-2.1:** Given a PR with a lint error, a type error or a failing test, when CI runs, then the PR is blocked.
- **AC-2.2:** Given a commit message that is not a Conventional Commit, when committing locally, then the hook rejects it.
- **AC-3.1:** Given a merge to `master`, when the deploy workflow finishes, then the app is reachable on Cloudflare Pages.
- **AC-3.2:** Given a PR, when CI finishes, then a preview URL is available.

## Functional requirements

- **FR-001:** pnpm workspace with `apps/web`, `packages/deck-core`, `packages/card-data`, `packages/engine` (stub).
- **FR-002:** TypeScript strict config shared across packages (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- **FR-003:** ESLint flat config with import-boundary rules per the [architecture](../../architecture/overview.md); Prettier; EditorConfig.
- **FR-004:** Vitest configured with coverage thresholds (`deck-core` ≥ 90%); Playwright with an axe smoke test.
- **FR-005:** lefthook runs lint-staged and commitlint (Conventional Commits).
- **FR-006:** GitHub Actions `ci.yml` and `deploy.yml` per [ci-cd](../../engineering/ci-cd.md).
- **FR-007:** Bundle-size check failing above 200 KB gzip initial JS, with route/feature code-splitting configured from the start.
- **FR-008:** Strict CSP configured through Cloudflare Pages `_headers`, with `connect-src` and `img-src` allowing the configurable R2 asset origin (starting with `*.pages.dev` and `*.r2.dev`).
- **FR-009:** Renovate configuration for grouped weekly pnpm monorepo dependency updates.
- **FR-010:** Top-level React `ErrorBoundary` with a clean recovery UI.

## Non-functional requirements

- **NFR-001:** CI completes in under 10 minutes using dependency caching.
- **NFR-002:** The hello-world page scores ≥ 95 in Lighthouse performance and accessibility.

## Out of scope

- Any card data or deck feature.
- Custom domain purchase/DNS setup (start on free `*.pages.dev` + `*.r2.dev`).

## Dependencies

- ADRs 0002, 0004, 0006, 0009, 0010.

## UX notes

- Hello-world page: app shell with a skip link, landmark regions and a light/dark theme respecting `prefers-color-scheme`.

## Open questions

- None (all M0 decisions resolved).
