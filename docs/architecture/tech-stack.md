# Tech stack

**Last updated:** 2026-11-30. Version policy: use the latest stable major at project start; update through Renovate; majors need a passing CI and, if impactful, an ADR. Route/feature code-splitting is required to stay within the 200 KB gzip initial JS budget.

| Area            | Technology                                                                                | Rationale                                             | ADR                                                    |
| --------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------ |
| Language        | TypeScript (strict)                                                                       | Type-safe domain model                                | [0002](../adr/0002-react-vite-spa.md)                  |
| UI              | React 19 + Vite                                                                           | Ecosystem, familiarity, static output                 | [0002](../adr/0002-react-vite-spa.md)                  |
| Architecture    | Client-only SPA + `vite-plugin-pwa` (app-shell SW)                                        | No server cost; real offline reload starting in M1/M2 | [0003](../adr/0003-client-only-architecture.md)        |
| Repo            | pnpm workspaces, Node 24 LTS                                                              | Fast, strict, shared packages                         | [0004](../adr/0004-pnpm-monorepo.md)                   |
| Data            | BabelCDB, LFLists, YGOPRODeck, `sharp`                                                    | Engine-compatible, current, local WebP resizing       | [0005](../adr/0005-card-data-sources.md)               |
| Hosting         | Cloudflare Pages + R2                                                                     | Free, unlimited bandwidth, no egress fees             | [0006](../adr/0006-hosting-cloudflare-pages-r2.md)     |
| License         | AGPL-3.0                                                                                  | Compatible with ocgcore and scripts                   | [0007](../adr/0007-agpl-3-license.md)                  |
| State / storage | Zustand, Dexie (IndexedDB)                                                                | Small, simple, offline                                | [0008](../adr/0008-state-and-persistence.md)           |
| UI styling      | Tailwind CSS v4, Radix UI                                                                 | Productivity with accessible primitives               | [0009](../adr/0009-ui-styling-and-a11y.md)             |
| Interaction     | dnd-kit (fallback: Pragmatic Drag and Drop), TanStack Virtual, React Router v7 (SPA mode) | Accessible DnD, large lists, routing                  | [0009](../adr/0009-ui-styling-and-a11y.md)             |
| Search          | MiniSearch                                                                                | Fast client-side full-text search                     | [0008](../adr/0008-state-and-persistence.md)           |
| i18n            | i18next                                                                                   | EN first, ES later                                    | n/a                                                    |
| Tests           | Vitest, Testing Library, Playwright, axe                                                  | Fast unit tests, real-browser e2e and a11y            | [0010](../adr/0010-testing-tooling.md)                 |
| Quality         | ESLint (flat), Prettier, lefthook, commitlint, Renovate                                   | Consistent code, commits and dependency updates       | [coding standards](../engineering/coding-standards.md) |
| CI/CD           | GitHub Actions                                                                            | Free for public repos                                 | [ci-cd](../engineering/ci-cd.md)                       |
