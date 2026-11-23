# ADR 0002: React + Vite single-page app

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

The app is a highly interactive client-side tool (deck editor, board) with no server rendering needs and static hosting.

## Decision

Use **React 19 + Vite + TypeScript** as a static SPA, with React Router v7 in SPA/library mode.

## Consequences

- (+) Huge ecosystem (dnd-kit, Radix, Testing Library), fast dev server, static output.
- (+) Chosen by the maintainer for familiarity and hiring relevance.
- (−) Larger runtime than Svelte; mitigated by code splitting and the bundle budget.
- (−) No SSR/SEO beyond the shell; acceptable for a tool.

## Alternatives considered

- **SvelteKit:** smaller bundles, but smaller ecosystem for the chosen libraries.
- **Next.js (static export):** unneeded server features and complexity.
