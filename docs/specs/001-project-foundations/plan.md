# Plan 001: Project foundations

- **Spec:** [spec.md](spec.md)
- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-30
- **Last updated:** 2026-11-30

## Technical approach

Establish a strict, self-enforcing pnpm monorepo on Node 24 LTS (with `packageManager` pinned via Corepack) so every quality gate in the [constitution](../../constitution.md) is automated before any domain feature is written.

### Workspace & package layout

- Package scope: `@ygo-gaia/*`.
- Workspaces declared in `pnpm-workspace.yaml`:
  - `apps/web` (`@ygo-gaia/web`): React 19 + Vite + TypeScript + Tailwind CSS v4 + React Router v7 (SPA mode, lazy routes) + Radix UI.
  - `packages/deck-core` (`@ygo-gaia/deck-core`): Pure TypeScript domain library (zero React/DOM/Node I/O imports). Starts with a minimal placeholder utility + unit test proving ≥ 90% coverage enforcement.
  - `packages/card-data` (`@ygo-gaia/card-data`): Node CLI/pipeline package stub ready for M1.
  - `packages/engine` (`@ygo-gaia/engine`): Engine wrapper stub ready for the M2 spike and M5.

### TypeScript & linting

- Shared `tsconfig.base.json` at repo root with `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `verbatimModuleSyntax: true`, `isolatedModules: true`.
- Root `eslint.config.js` (flat config) with `typescript-eslint` strict type-checked rules, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `eslint-plugin-import-x` (import order, no cycles, named exports only except tool config files), and architectural boundary rules enforcing:
  - `packages/deck-core` cannot import `apps/web`, `packages/card-data`, `packages/engine`, `react`, `react-dom`, or Node built-ins.
  - `apps/web` cannot import `packages/card-data`.
  - Cross-feature imports inside `apps/web/src/features/*` go through each feature's `index.ts`.
- Prettier configured at root alongside `.editorconfig`.

### App shell, routing & code-splitting

- `apps/web` ships a minimal accessible shell:
  - Skip-to-content link, `<header>`, `<nav>`, `<main id="main-content">`, `<footer>` landmarks.
  - Light/dark theme via CSS custom properties + Tailwind v4 respecting `prefers-color-scheme`.
  - Top-level `ErrorBoundary` with an accessible fallback and reload/reset action.
  - React Router v7 in SPA/library mode with lazy route chunks so initial entry JS stays far below the 200 KB gzip budget.
- Environment-driven asset origin (`VITE_ASSET_ORIGIN`, defaulting to empty/same-origin in dev and configurable for `*.r2.dev` or a custom domain in Cloudflare Pages).

### Security headers & CSP

- Cloudflare Pages `_headers` template generated at build time (or maintained in `apps/web/public/_headers` with build-time substitution of `VITE_ASSET_ORIGIN`) enforcing:
  - Strict `Content-Security-Policy` (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: <R2_ORIGIN>; connect-src 'self' <R2_ORIGIN>; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`).
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
  - SPA fallback routing via `apps/web/public/_redirects` (`/* /index.html 200`).

### Testing, bundle budget & hooks

- **Unit & component:** Root Vitest workspace (`vitest.config.ts`) running all packages, with coverage thresholds enforced at ≥ 90% lines/branches for `packages/deck-core` (`@vitest/coverage-v8`).
- **E2E & a11y:** Playwright (`apps/web/playwright.config.ts`) running against `vite preview` with a smoke test verifying shell landmarks, skip link, keyboard focus, error boundary behavior, and zero serious/critical violations via `@axe-core/playwright`.
- **Bundle budget:** A lightweight Node check script (`scripts/check-bundle-size.mjs`) inspecting Vite's built manifest/entry chunks in `apps/web/dist` and failing CI if initial entry JS exceeds **200 KB gzip** (also reporting total gzip bytes for visibility).
- **Git hooks:** `lefthook.yml` runs `eslint` + `prettier --check` on staged files (`pre-commit`) and `commitlint` (`commit-msg`) enforcing Conventional Commits with allowed scopes (`web`, `deck-core`, `card-data`, `engine`, `docs`, `ci`, `repo`).

### CI/CD & Renovate

- `.github/workflows/ci.yml`: Runs on PRs and pushes to `master` with pnpm store caching and Playwright browser caching. Jobs: `lint-and-typecheck`, `test` (unit + component + coverage), `build-and-budget` (Vite build + 200 KB gzip check), `e2e-and-a11y` (Playwright + axe).
- `.github/workflows/deploy.yml`: Deploys `apps/web/dist` to Cloudflare Pages via `cloudflare/wrangler-action` on pushes to `master` (production) and PRs (preview deployments, only for same-repo PRs so secrets are never exposed to forks).
- `renovate.json`: Grouped weekly updates for pnpm monorepo, automerge disabled until reviewed.

## Affected modules

| Path                                                                                       | Role                                                                                                    |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`                                | Root workspace scripts (`check`, `lint`, `typecheck`, `test`, `build`, `e2e`) and strict TS config      |
| `eslint.config.js`, `.prettierrc`, `lefthook.yml`, `commitlint.config.js`, `renovate.json` | Code quality, boundaries, hooks and dependency automation                                               |
| `scripts/check-bundle-size.mjs`                                                            | Enforces ≤ 200 KB gzip initial JS budget                                                                |
| `apps/web/`                                                                                | React 19 + Vite SPA shell, `ErrorBoundary`, Tailwind v4, `_headers`, `_redirects`, Playwright e2e + axe |
| `packages/deck-core/`                                                                      | Pure TS package skeleton + starter test                                                                 |
| `packages/card-data/`                                                                      | Node pipeline package stub                                                                              |
| `packages/engine/`                                                                         | Engine wrapper package stub                                                                             |
| `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`                                 | CI quality gates and Cloudflare Pages deploys                                                           |
| `README.md`, `CONTRIBUTING.md`                                                             | Replace "coming in M0" with real setup and script instructions                                          |

## Data models and types

No domain models yet. `packages/deck-core` exports a typed `Result<T, E>` helper (per [coding standards](../../engineering/coding-standards.md)) so error handling patterns are established from M0.

## Interfaces and contracts

### Root pnpm scripts

- `pnpm check`: runs `lint`, `typecheck`, and `test` sequentially/in parallel (single contributor gate for `AC-1.1`).
- `pnpm lint`: ESLint + Prettier check across all workspaces.
- `pnpm typecheck`: `tsc --noEmit` across all workspaces.
- `pnpm test` / `pnpm test:coverage`: Vitest unit + component suite (with ≥ 90% `deck-core` threshold).
- `pnpm build`: builds workspaces + `apps/web` production bundle + runs `check-bundle-size`.
- `pnpm e2e`: builds `apps/web` and executes Playwright + axe against `vite preview`.

### Environment variables (`apps/web/.env.example`)

- `VITE_ASSET_ORIGIN`: Base origin for R2 card data and images (empty in local fixture mode; `https://<bucket>.r2.dev` or custom domain in production).

## Test plan

| Acceptance / NFR | Automated verification                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `AC-1.1`         | Local and CI execution of `pnpm install --frozen-lockfile && pnpm check`                                      |
| `AC-2.1`         | CI workflow runs lint, typecheck, test, build/budget and e2e as required status checks                        |
| `AC-2.2`         | Commitlint unit check / manual hook test rejecting an invalid message (e.g. `"bad message"`)                  |
| `AC-3.1`         | `deploy.yml` production deploy on merge to `master` + curl/smoke verification of live URL and CSP headers     |
| `AC-3.2`         | `deploy.yml` PR preview deploy posting preview URL on PR                                                      |
| `FR-003`         | ESLint boundary check test (verifying `deck-core` importing `react` fails lint)                               |
| `FR-004`         | Vitest coverage threshold gate on `deck-core` (≥ 90%) + Playwright axe test (`0` serious/critical violations) |
| `FR-007`         | `scripts/check-bundle-size.mjs` asserting initial entry JS ≤ 200 KB gzip                                      |
| `FR-010`         | Component unit test triggering a thrown error inside `ErrorBoundary` and verifying accessible fallback        |
| `NFR-001`        | Inspect CI run duration (< 10 min with warm cache)                                                            |
| `NFR-002`        | Run Lighthouse against built preview (Performance ≥ 95, Accessibility ≥ 95)                                   |

## Risks and mitigations

| Risk                                                                         | Mitigation                                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm` not installed globally on contributor machines                        | Pin `packageManager` in root `package.json` and document `corepack enable` in `CONTRIBUTING.md`.        |
| CSP `style-src 'self'` breaks Vite dev/HMR inline styles                     | Apply strict `_headers` only to production/preview Cloudflare Pages builds, not Vite dev server.        |
| Cloudflare Pages preview deploys failing on PRs from forks (missing secrets) | Gate `deploy.yml` preview job on `github.event.pull_request.head.repo.full_name == github.repository`.  |
| React 19 + ESLint / Testing Library peer dependency mismatches               | Verify exact compatible versions during `T-001` and lock via `pnpm-lock.yaml`.                          |
| Initial bundle creeping close to 200 KB gzip                                 | Measure entry chunks from M0 via `check-bundle-size.mjs` and enforce lazy route loading from the start. |

## Rollout

1. Implement tasks `T-001` through `T-011` on branch `feat/001-project-foundations`.
2. Verify `pnpm check`, `pnpm build`, `pnpm e2e`, and Lighthouse locally.
3. Push repository to GitHub, configure Cloudflare Pages project and repository secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`), and enable branch protection on `master`.
4. Merge PR into `master`, confirm production deploy and live CSP headers, and mark Spec 001 and Plan 001 as `Implemented`.

## ADRs

- [ADR 0002: React + Vite single-page app](../../adr/0002-react-vite-spa.md)
- [ADR 0004: pnpm monorepo](../../adr/0004-pnpm-monorepo.md)
- [ADR 0006: Hosting on Cloudflare Pages + R2](../../adr/0006-hosting-cloudflare-pages-r2.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
