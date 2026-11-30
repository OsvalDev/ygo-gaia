# CI/CD

**Last updated:** 2026-11-30

## Workflows

| Workflow         | Trigger                           | Steps                                                                                                                                 |
| ---------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`         | Pull requests, pushes to `master` | Install (pnpm, cached), lint, typecheck, unit and component tests with coverage, build with bundle-size check, Playwright e2e and axe |
| `deploy.yml`     | Push to `master` after CI passes  | Build `apps/web`, deploy to Cloudflare Pages (preview deployments on PRs)                                                             |
| `sync-cards.yml` | Daily cron and manual dispatch    | Run `packages/card-data` pipeline, validate output, upload data and new images to R2, publish new `manifest.json` last                |

## Secrets (names only)

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET`

Secrets are scoped to the minimum permissions and are never exposed to PRs from forks.

## Branch protection on `master`

- Pull request required; at least the CI checks must pass.
- Linear history; squash merge with a Conventional Commit title.
- No force pushes.

## Releases

Semantic versioning with tags; changelog generated from Conventional Commits.

## Dependency updates

Renovate opens grouped weekly PRs for the pnpm monorepo; CI must pass before merge.
