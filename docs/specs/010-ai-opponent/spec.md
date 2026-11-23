# Spec 010: AI opponent

- **Status:** Idea
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23
- **Milestone:** M6

## Summary

An AI opponent that plays legal, reasonable moves against the player, on top of the engine from spec 009.

## Goals

- A baseline opponent that never makes illegal moves (the engine only offers legal choices).
- Difficulty levels (random, heuristic).
- Runs entirely in the browser without blocking the UI.

## Key user stories

- As a player, I want to practice against an opponent that responds to my plays.
- As a player, I want to choose the opponent's deck.

## Options to evaluate (needs an ADR)

1. Custom heuristic AI in TypeScript over engine responses (simple, controllable, limited strength).
2. Port of WindBot (C#) compiled through .NET WebAssembly (strong per-deck scripts, heavy download and complex integration).
3. Hybrid: heuristics first, evaluate WindBot later.

## Open questions

- What is the acceptable bundle size and startup cost for the AI?
- Licensing of WindBot and its deck scripts.

## Risks

- **Highest-risk item of the roadmap.** Strong play requires per-deck logic.
- Time and complexity may exceed the value; re-evaluate after M5.
