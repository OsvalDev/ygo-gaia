# Contributing

Thanks for your interest. This project follows **Spec-Driven Development (SDD)**.

## Workflow

```mermaid
flowchart LR
    A["Idea / issue"] --> B["Spec (spec.md)"]
    B --> C["Review: Accepted"]
    C --> D["Plan (plan.md)"]
    D --> E["Tasks (tasks.md)"]
    E --> F["Implement + tests"]
    F --> G["Verify vs acceptance criteria"]
    G --> H["Spec: Implemented"]
```

1. Open an issue using the feature template and say whether a spec exists.
2. Write or update `docs/specs/NNN-slug/spec.md` from the [spec template](docs/templates/spec-template.md). A spec PR must be merged as **Accepted** before code PRs.
3. Add `plan.md` and `tasks.md` from the templates.
4. Implement tasks in small PRs that reference task IDs (`T-001`) and requirement IDs (`FR-001`, `AC-1.1`).
5. Update the spec status and docs in the same PR as the behavior change.

Significant technical decisions need an [ADR](docs/adr/0000-template.md).

## Branches and commits

- Branches: `feat/NNN-slug`, `fix/short-desc`, `docs/short-desc`, `chore/short-desc`.
- [Conventional Commits](https://www.conventionalcommits.org/): `feat(deck-core): add ydke codec`. Allowed scopes: `web`, `deck-core`, `card-data`, `engine`, `docs`, `ci`, `repo`.
- Squash-merge into `master`; the PR title follows Conventional Commits.

## Definition of Done

- Acceptance criteria of the linked spec are met and covered by tests.
- Lint, typecheck, unit, component and e2e/a11y checks pass in CI.
- No `any`, no unexplained lint suppressions.
- Performance budgets in the [constitution](docs/constitution.md) respected.
- Keyboard-operable and passes axe checks.
- Docs, spec status and ADRs updated.

## Local setup

Requirements: **Node 24 LTS** and **pnpm** (via `corepack enable`).

```bash
corepack enable
pnpm install
pnpm check
```

Useful workspace commands:

- `pnpm dev`: start the web app dev server.
- `pnpm build`: build all packages and run the initial JS bundle-size check.
- `pnpm e2e`: run Playwright + `@axe-core/playwright` tests (install browser once with `pnpm --filter @ygo-gaia/web exec playwright install chromium`).

## Conduct

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
