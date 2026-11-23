# Constitution

**Status:** Accepted · **Owner:** OsvalDev · **Created:** 2026-11-23 · **Last updated:** 2026-11-23

These principles are non-negotiable. Specs, plans and PRs must comply. Deviations require amending this document.

1. **Spec first.** No feature code is merged without an `Accepted` spec. Docs-only and trivial fixes are exempt.
2. **Client-only, offline-friendly.** The product is a static SPA with no game server. After the first load, deck building works offline. Any backend (e.g. cloud sync) is optional and never required for core features.
3. **TypeScript strict, no `any`.** `strict: true`, `noUncheckedIndexedAccess`. Use `unknown` and narrowing. Suppressions need a written reason.
4. **Pure domain core.** Deck rules, codecs and probability math live in `packages/deck-core`: pure TypeScript, no React, no DOM, no I/O. Line coverage ≥ 90%.
5. **Test pyramid.** Many unit tests, fewer component tests, a small set of e2e flows. Every acceptance criterion maps to at least one automated test where feasible. See [testing strategy](engineering/testing-strategy.md).
6. **Accessible by default.** WCAG 2.2 AA. All deck editing is operable by keyboard alone (drag-and-drop is never the only way). CI runs axe checks.
7. **Performance budgets.**
   - Initial JavaScript ≤ 200 KB gzip.
   - LCP < 2.5 s and INP < 200 ms on a mid-range mobile profile.
   - Card search < 50 ms over about 14,000 cards.
   - Long lists are virtualized. Images are lazy-loaded WebP/AVIF.
8. **Secure by design.** Imported files (`.ydk`, `ydke://`) are untrusted: validate, size-limit and never `eval` or inject as HTML. Strict Content Security Policy. Dependencies are audited and kept updated.
9. **Legal and non-commercial.** No ads or monetization. Card data and images are replaceable or removable without code changes. Honor takedown requests promptly. See [LEGAL.md](../LEGAL.md).
10. **Conventional Commits and semver.** Commit and PR titles follow Conventional Commits; releases follow semantic versioning.
11. **Decisions are recorded.** Significant technical decisions get an [ADR](adr/0000-template.md).
12. **Documentation is part of the change.** Behavior changes update the spec, docs and ADRs in the same PR.

## Amending

Open a PR modifying this file, explain the rationale, and record an ADR. Amendments require explicit maintainer approval and bump the "Last updated" date.
