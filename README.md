# YGO Gaia

A web-first Yu-Gi-Oh! **deck builder** with an integrated **solo / AI simulator**. It runs entirely in the browser, with no game server and no online PvP, and is hosted for free.

![CI](https://img.shields.io/badge/CI-pending-lightgrey)
![License](https://img.shields.io/badge/license-AGPL--3.0-blue)
![Status](https://img.shields.io/badge/status-M5%20Implemented-brightgreen)

## Features

### Implemented (M0–M5)

- Fast card search and filters over the full card pool, kept up to date automatically.
- Deck editor with Main / Extra / Side zones, drag-and-drop and full keyboard support.
- Banlist validation for TCG and OCG formats.
- Import / export of `.ydk` and `ydke://`, compatible with EDOPro, YGO Omega and Dueling Nexus.
- Test hand (goldfishing) and hypergeometric probability calculator.
- Manual sandbox board and rules-enforced solo duel mode (`/duel`, powered by `ocgcore` compiled to WASM + Lua `CardScripts`).

### Upcoming (M6–M7)

- AI opponent (M6).
- Optional accounts, full PWA polish, and Spanish localization (M7).

## Roadmap

| Milestone | Scope                                                                      |
| --------- | -------------------------------------------------------------------------- |
| M0        | Foundations: repo, tooling, CI, deploy                                     |
| M1        | Card data pipeline, search and basic offline shell                         |
| M2        | Deck editor, validation, import/export, offline decks + early engine spike |
| M3        | Test hand and probabilities                                                |
| M4        | Sandbox board                                                              |
| M5        | Rules-enforced solo mode                                                   |
| M6        | AI opponent                                                                |
| M7        | Optional accounts, full PWA polish, Spanish localization                   |

Details: [roadmap](docs/product/roadmap.md).

## Tech stack

TypeScript (strict), React 19, Vite, pnpm workspaces, Zustand, Dexie, Tailwind CSS v4, Radix UI, dnd-kit, MiniSearch, Vitest, Playwright. Hosted on Cloudflare Pages + R2.
Rationale for every choice is recorded in [`docs/adr`](docs/adr) and [tech stack](docs/architecture/tech-stack.md).

## How this repo works (Spec-Driven Development)

No feature is coded before it has an accepted specification.

1. [Constitution](docs/constitution.md): non-negotiable principles.
2. [Specs](docs/specs/README.md): what and why, with testable acceptance criteria.
3. Plan: how (per-spec `plan.md`, from the [template](docs/templates/plan-template.md)).
4. Tasks: small traceable steps (per-spec `tasks.md`).
5. Implement and verify against the acceptance criteria.

Start at the [docs index](docs/README.md) and read [CONTRIBUTING](CONTRIBUTING.md).

## Getting started

Requirements: **Node 24 LTS** and **pnpm** (`corepack enable`).

```bash
pnpm install
pnpm check      # lint, typecheck, and unit/component tests with coverage
pnpm dev:engine # sync local CardScripts for /duel ocgcore-wasm execution
pnpm dev        # start apps/web locally
pnpm build      # build workspaces and verify <= 200 KB gzip initial JS budget
pnpm e2e        # run Playwright + axe accessibility tests against preview
```

## Legal

Unofficial fan project, not affiliated with or endorsed by Konami. Card names, text and artwork belong to their respective owners. Non-commercial. See [LEGAL.md](LEGAL.md).

## License

[AGPL-3.0](LICENSE).
