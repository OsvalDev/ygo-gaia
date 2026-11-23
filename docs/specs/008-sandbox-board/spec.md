# Spec 008: Sandbox board

- **Status:** Idea
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23
- **Milestone:** M4

## Summary

A manual board (similar to DuelingBook) where the player moves cards between zones without rules enforcement, to goldfish combos.

## Goals

- Standard field layout: monster zones, spell/trap zones, Extra Monster Zones, field zone, Graveyard, Banished, Deck, Extra Deck, hand.
- Smooth card movement, positions (ATK/DEF, face-up/face-down), counters, notes, undo/redo.
- Save and replay of states (optional).

## Key user stories

- As a player, I want to load my deck and play it by moving cards manually.
- As a player, I want to undo mistakes and reset the board quickly.
- As a keyboard user, I want to move cards without a pointer.

## Open questions

- Rendering approach: DOM/CSS versus PixiJS (canvas/WebGL). Needs a spike and an ADR against the performance budget and accessibility.
- How to expose the board to assistive technologies?

## Risks

- Accessibility of a canvas board; mitigation: DOM-based rendering or a parallel accessible representation.
- Scope creep towards rules enforcement (that is spec 009).
