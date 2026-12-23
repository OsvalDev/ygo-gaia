# ADR 0009: UI styling and accessibility

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-12-22

## Context

WCAG 2.2 AA and keyboard operability are constitutional requirements. We also need fast styling and large-list performance.

## Decision

- **Tailwind CSS v4** for styling.
- **Radix UI** primitives for accessible dialogs, menus, tabs and tooltips.
- **dnd-kit** for drag-and-drop with its keyboard sensor, plus explicit non-drag actions. Verified compatible with React 19 (`19.3.1`) under strict pnpm peer resolution on 2026-11-30 (`@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0`, `@dnd-kit/utilities@3.2.2` pass `tsc` and Vitest/jsdom smoke tests); **`@atlaskit/pragmatic-drag-and-drop`** remains the approved fallback if future issues arise.
- **TanStack Virtual** for card grids.
- Use one responsive application header across routes. Keep shared navigation aligned beside the home-linked brand; allow feature-specific controls in a separate right-side slot without duplicating the shared navigation.

## Consequences

- (+) Accessible building blocks and small CSS output.
- (+) Documented fallback avoids blocking M2 on React 19 peer-dependency friction.
- (−) Utility-class markup verbosity; mitigated by components.

## Alternatives considered

- CSS Modules: more boilerplate for design tokens.
- A full component library (MUI): heavier and harder to customize.
