# ADR 0011: Sandbox board rendering

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01

## Context

Milestone M4 ([Spec 008](../specs/008-sandbox-board/spec.md)) introduces a manual, rules-free Sandbox board for goldfishing combos. The board must support smooth card movement across all standard Yu-Gi-Oh! zones, card rotations (`ATK`/`DEF`) and flips (face-up/face-down), Xyz material overlays, tokens, counters, notes, duel utilities, and snapshot/replay controls, while complying with [the constitution](../constitution.md):

- Initial JS bundle ≤ 200 KB gzip.
- INP < 200 ms on mid-range mobile.
- WCAG 2.2 AA accessibility with full keyboard operability (drag-and-drop is never the only way) and 0 `axe-core` violations in CI.

## Decision

Render the Sandbox board using **DOM/CSS with React and `@dnd-kit`** (already installed in `apps/web`), mounted inside a **lazy-loaded `Sandbox` tab** on `/deck` (`DeckEditorPage.tsx`).

## Consequences

- (+) **0 KB extra dependencies:** Reuses React 19, Tailwind CSS, Radix UI dialogs, and `@dnd-kit` already present in `apps/web`, while lazy-loading keeps the initial JS bundle unchanged.
- (+) **Native WCAG 2.2 AA accessibility:** Focus order, ARIA roles, keyboard selection/movement, `aria-live` announcements, and `@axe-core/playwright` checks work directly on semantic DOM elements without maintaining a parallel accessibility tree.
- (+) **Clean UI integration & testing:** Modals (pile inspector, token creator, snapshot/replay manager), card notes, counters, and CSS transitions live in one DOM tree and are testable with Vitest + Testing Library + Playwright without WebGL mocks.
- (−) **No GPU shader/particle effects:** Rich canvas-level animations are out of scope for M4. If M5/M6 later requires GPU-accelerated effects, a future ADR can evaluate a dedicated canvas layer.

## Alternatives considered

- **PixiJS (Canvas/WebGL):** Gives low-level sprite control, but adds significant bundle weight to the lazy chunk, renders an opaque `<canvas>` requiring a parallel synchronized DOM/ARIA layer for keyboard and screen-reader users, and complicates Vitest/jsdom testing.
- **Phaser 4 (Canvas/WebGL):** Stable v4.2.x engine with strong WebGL performance, but adds ~300+ KB gzip even in a lazy chunk, requires a parallel DOM/ARIA accessibility tree, introduces React ↔ `Phaser.Game` lifecycle synchronization overhead when switching tabs, and requires HTML overlays for accessible dialogs and notes.
