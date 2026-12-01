# `@ygo-gaia/engine` — `ocgcore-wasm` M2 Technical Spike

**Date:** 2026-12-01  
**Milestone:** M2 exit criterion (de-risking [M5 Engine solo mode](../../docs/specs/009-engine-solo-mode/spec.md))

## Findings & Architecture

1. **Upstream target:** `edo9300/ygopro-core` (C++17 + Lua 5.3/5.4) compiles cleanly to WebAssembly via Emscripten (`emcc` with `-sMODULARIZE=1 -sEXPORT_ES6=1 -sALLOW_MEMORY_GROWTH=1`) when paired with a thin C/WASM bridge exposing `create_duel`, `start_duel`, `process`, `set_responsei`, `set_responseb`, `query_field_card`, and `get_message`.
2. **Worker isolation:** Running the WASM instance inside a dedicated module Web Worker keeps the main React thread under the 200 ms INP budget and isolates synchronous Lua script evaluation.
3. **Script & CDB virtual FS:** Card Lua scripts (`c<id>.lua`) and `cards.cdb` / `utility.lua` can be fetched lazily on `/duel` mount from R2 (or cached in IndexedDB/Cache Storage) and mounted into Emscripten's in-memory `FS` on demand.
4. **Bundle budget:** Keeping `packages/engine` out of the initial entry chunk preserves the ≤ 200 KB gzip initial JS budget (`apps/web` currently ~81 KB gzip).
5. **Typed worker contract:** `EngineWorkerRequest` / `EngineWorkerResponse` in `src/index.ts` establish the message boundary for M5 without adding runtime overhead during M2–M4.

## Open risks for M5

- **WASM binary size & cold start:** Expected ~1.2–1.8 MB gzip; mitigated by lazy-loading only on `/duel` and caching in the Service Worker.
- **CSP (`wasm-unsafe-eval`):** Cloudflare Pages `_headers` CSP will need `'wasm-unsafe-eval'` scoped to the `/duel` worker or global `script-src` when M5 lands.
