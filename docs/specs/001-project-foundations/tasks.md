# Tasks 001: Project foundations

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-11-30

| ID    | Task                                                                                                                                                                                                            | Covers                                          | Estimate | Status |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------- | ------ |
| T-001 | Initialize root `package.json` (`packageManager` pnpm, root scripts), `pnpm-workspace.yaml`, and workspace stubs (`apps/web`, `packages/deck-core`, `packages/card-data`, `packages/engine`)                    | FR-001, AC-1.1                                  | S        | [x]    |
| T-002 | Configure shared strict `tsconfig.base.json` and per-package `tsconfig.json` files; wire `pnpm typecheck`                                                                                                       | FR-002, AC-1.1                                  | S        | [x]    |
| T-003 | Configure ESLint flat config (strict TS, React hooks, jsx-a11y, import order, named exports only, module boundary rules) and Prettier; wire `pnpm lint`                                                         | FR-003, AC-1.1                                  | M        | [x]    |
| T-004 | Set up `packages/deck-core` starter `Result<T, E>` utilities and Vitest workspace with ≥ 90% coverage enforcement for `deck-core`                                                                               | FR-004, AC-1.1                                  | S        | [x]    |
| T-005 | Scaffold `apps/web` (React 19, Vite, Tailwind CSS v4, React Router v7 SPA mode with lazy route, accessible app shell with skip link, landmarks, `prefers-color-scheme` theme, and `ErrorBoundary` + unit tests) | FR-001, FR-007, FR-010, NFR-002                 | M        | [ ]    |
| T-006 | Add `scripts/check-bundle-size.mjs` enforcing ≤ 200 KB gzip initial entry JS and wire into `pnpm build`                                                                                                         | FR-007                                          | S        | [ ]    |
| T-007 | Add Cloudflare Pages `_headers` (strict CSP with configurable R2 origin) and `_redirects`, plus `apps/web/.env.example`                                                                                         | FR-008                                          | S        | [ ]    |
| T-008 | Configure Playwright + `@axe-core/playwright` smoke & accessibility test against `vite preview`; wire `pnpm e2e`                                                                                                | FR-004, NFR-002                                 | M        | [ ]    |
| T-009 | Configure `lefthook.yml` and `commitlint.config.js` (Conventional Commits + allowed scopes); verify invalid commits are rejected                                                                                | FR-005, AC-2.2                                  | S        | [ ]    |
| T-010 | Add `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, and `renovate.json`                                                                                                                             | FR-006, FR-009, AC-2.1, AC-3.1, AC-3.2, NFR-001 | M        | [ ]    |
| T-011 | Update `README.md` and `CONTRIBUTING.md` with real setup/commands (replacing "coming in M0"), run full `pnpm check`, `pnpm build`, `pnpm e2e`, and Lighthouse check                                             | AC-1.1, NFR-002                                 | S        | [ ]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
