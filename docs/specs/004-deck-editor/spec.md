# Spec 004: Deck editor

- **Status:** Implemented
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-12-22
- **Milestone:** M2

## Summary

A deck editor with Main, Extra and Side zones, drag-and-drop and keyboard interaction, live counts, multiple local decks and offline persistence.

## Motivation

This is the core feature of the product. See the [vision](../../product/vision.md).

## User stories

- **US-1:** As a builder, I want to add cards to my deck from search results.
- **US-2:** As a builder, I want Extra Deck monsters to go to the Extra zone automatically.
- **US-3:** As a keyboard or screen-reader user, I want to do everything without dragging.
- **US-4:** As a builder, I want to keep several decks and not lose them.

## Acceptance criteria

- **AC-1.1:** Given a card in the results, when I drag it, press the add button, or use the keyboard shortcut, then it is added to the right zone.
- **AC-2.1:** Given a Fusion, Synchro, Xyz or Link monster, when added, then it goes to the Extra Deck; any other card goes to Main (Pendulum monsters go to Main unless they are also Fusion/Synchro/Xyz).
- **AC-2.2:** Given a card I explicitly move to Side, when moved, then it counts toward Side.
- **AC-3.1:** Given the editor, when I use only the keyboard, then I can add, remove, move between zones and reorder cards, and the changes are announced to screen readers.
- **AC-4.1:** Given edits, when I reload the page, then the deck is restored from IndexedDB within 500 ms.
- **AC-4.2:** Given multiple decks, when I create, rename, duplicate or delete one, then the list updates and deletion requires confirmation (with undo).
- **AC-4.3:** Given local decks, when I export a full JSON backup and restore it in a fresh browser state, then all decks and metadata are restored cleanly.
- **AC-5.1:** Given the editor, when cards change, then Main/Extra/Side counts and a per-type breakdown update live.
- **AC-6.1:** Given a Token card, when I attempt to add it to Main, Extra or Side, then it is prevented with an accessible notice.
- **AC-7.1:** Given a fresh visitor with no saved decks, when they open the editor, then 1–2 preloaded demo decks are offered for one-click loading.

## Functional requirements

- **FR-001:** Three zones with counts: Main (40–60), Extra (0–15), Side (0–15). Display repeated copies individually in the grid.
- **FR-002:** Add, remove, move between zones; undo and redo (at least 50 steps). Support power-user shortcuts: right-click to add/remove a copy quickly, `/` to focus card search, and `Ctrl+Z` / `Ctrl+Y` (or `Cmd+Z` / `Cmd+Shift+Z`) for undo/redo.
- **FR-003:** Automatic routing based on card type flags, overridable for Side. Block adding Tokens (`isToken: true`) to deck zones.
- **FR-004:** Each zone can be sorted by type, name, or level; choosing a sort criterion applies it immediately. Saving the active deck reports the result without shifting the editor layout.
- **FR-005:** Decks persisted in IndexedDB (Dexie) with explicit schema versioning/migrations, graceful handling of `QuotaExceededError` or restricted private-browsing storage, and fields `id`, `name`, `format`, `createdAt`, `updatedAt` and passcode lists. Unknown passcodes (removed or unavailable) are kept and flagged.
- **FR-006:** Deck list with create, rename, duplicate, delete, plus full backup/restore of all local decks as a `.json` file.
- **FR-007:** Editing is allowed while validation errors exist; errors are shown inline (see [spec 005](../005-deck-validation-and-banlists/spec.md)).
- **FR-008:** Responsive layout (editor beside search on desktop, tabs on mobile).
- **FR-009:** Ship 1–2 preloaded demo decks loadable with one click for onboarding and portfolio demos.

## Non-functional requirements

- **NFR-001:** Adding or removing a card updates the UI in < 100 ms (INP < 200 ms).
- **NFR-002:** WCAG 2.2 AA, including drag alternatives (WCAG 2.5.7).
- **NFR-003:** All deck state mutations are pure functions in `deck-core` with unit tests.

## Out of scope

- Cloud sync, sharing links (spec 006), deck statistics beyond counts (spec 007), stacked card view.

## Dependencies

- [Spec 003](../003-card-search-and-filters/spec.md), [ADR 0008](../../adr/0008-state-and-persistence.md), [ADR 0009](../../adr/0009-ui-styling-and-a11y.md).

## UX notes

- Repeated copies appear individually in the grid (EDOPro / Master Duel style). Pointer drag activates only after a small distance so clicks still work.
- Explore cards use a four-column image grid with advanced filters; names, card types and deck copy counts remain in the Card Details panel.
- Extra and Side retain their 15-column layouts, with compact card controls constrained to each card tile.
- Main Deck sorting applies as soon as the criterion is selected. The Save action persists the active deck and reports success or storage failure in a fixed notice.
- The `.ydk` file chooser uses the deck editor's dark theme styling.
- All application routes use the same responsive header, with the YGO Gaia brand linking to the home page and shared navigation links aligned beside it. Deck management and editor tabs remain exclusive right-side content on `/deck`; do not add a duplicate Home link or a separate Solo Duel action there.
- The `/deck` header spans the same full width as headers on other routes, despite the editor workspace's inset layout. A trailing slash on `/deck/` must not render a second application header.

## Open questions

- None (all M2 editor decisions resolved).

## Implementation update: 2026-12-22

The deck editor implementation has been refined with the following UI and interaction updates:

- Added an in-editor card details panel, companion search/sidebar controls, and clearer validation presentation.
- Improved application-shell navigation and deck-editor context for desktop and mobile layouts.
- Added a unified Main/Extra/Side card grid with drag previews, per-zone sorting, explicit card controls and consistent empty-slot rendering.
- Added and strengthened component coverage for zone grids, deck editing, validation and banlist behavior.
- Enforced the active format copy limits (including Forbidden/Limited/Semi-Limited) and exposed accessible notices when cards cannot be added.
- Enforced domain limits of 60 cards in Main and 15 cards in Extra or Side, including moves between zones.
- Added accessible feedback and copy-limit notices for rejected additions and full-zone moves.
- Refined card exploration with advanced filters and image-only four-column results, leaving card names, types and copy counts to Card Details.
- Preserved 15-column Extra/Side grids while making per-card controls fit within narrow card tiles.
- Applied Main Deck sort changes immediately on criterion selection and moved save feedback into the fixed notice used by other editor messages.
- Styled the imported deck file chooser to match the editor theme.
- Reused one responsive application header across routes, aligned its links consistently, kept editor controls in its deck-only right-side area, and removed duplicate Home and Solo Duel navigation actions.

Repository changes documented here:

| Change                                                                              | Commit or state                                          |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Deck editor UI, card details, validation and editor state improvements              | `846b943 feat(web): improve deck editor UI`              |
| Unified zone layout and responsive zone grid refinements                            | `79992fb feat(web): refine deck zone layout`             |
| Banlist/copy-limit enforcement, zone capacity checks and regression tests           | `743eef5 feat(repo): enhance deck editor and validation` |
| Explorer, zone-control, immediate-sort, save-feedback and import-picker refinements | `feat(web): refine deck editor search and sorting`       |
