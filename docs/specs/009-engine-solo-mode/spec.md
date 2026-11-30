# Spec 009: Engine solo mode

- **Status:** Idea
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30
- **Milestone:** M5 (preceded by a 1-day technical spike at the end of M2)

## Summary

Run a rules-enforced solo duel in the browser by compiling Project Ignis `ocgcore` to WebAssembly, executing it in a Web Worker with the community Lua card scripts.

## Goals

- Typed message protocol between UI and worker (engine messages, player responses).
- Load `cards.cdb` and the needed Lua scripts lazily and cache them.
- Playable solo duel (goldfishing with enforced rules, then a dummy opponent).
- Full AGPL-3.0 compliance (source offered, notices).

## Key user stories

- As a player, I want the engine to apply chains, timing and legal-move restrictions so that I can test real interactions.
- As a player, I want the same board UI as the sandbox.

## Open questions

- Reuse an existing `ocgcore-wasm` build or build our own with Emscripten?
- How to deliver and update scripts (CardScripts) per card-data version while keeping the download small?
- Mapping engine messages to the board UI and to accessible announcements.

## Risks

- WASM build complexity and threading/memory constraints in the browser.
- Binary size and startup time versus the performance budget.
- Upstream API changes in ocgcore.
- Licensing obligations of distributing the engine and scripts.
