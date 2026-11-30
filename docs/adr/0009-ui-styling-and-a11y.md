# ADR 0009: UI styling and accessibility

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30

## Context

WCAG 2.2 AA and keyboard operability are constitutional requirements. We also need fast styling and large-list performance.

## Decision

- **Tailwind CSS v4** for styling.
- **Radix UI** primitives for accessible dialogs, menus, tabs and tooltips.
- **dnd-kit** for drag-and-drop with its keyboard sensor, plus explicit non-drag actions. Before starting M2, verify `@dnd-kit` compatibility with React 19 under strict pnpm peer resolution; if blocked, use **`@atlaskit/pragmatic-drag-and-drop`** as the approved fallback.
- **TanStack Virtual** for card grids.

## Consequences

- (+) Accessible building blocks and small CSS output.
- (+) Documented fallback avoids blocking M2 on React 19 peer-dependency friction.
- (−) Utility-class markup verbosity; mitigated by components.

## Alternatives considered

- CSS Modules: more boilerplate for design tokens.
- A full component library (MUI): heavier and harder to customize.
