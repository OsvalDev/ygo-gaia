# ADR 0012: ocgcore-wasm build, script delivery, `/duel` route, and CSP

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-12-01
- **Last updated:** 2026-12-02

## Context

Milestone M5 ([Spec 009](../specs/009-engine-solo-mode/spec.md)) introduces a rules-enforced solo duel mode powered by Project Ignis `ocgcore` and community Lua `CardScripts` running inside the browser. Before implementing M5, four architectural decisions needed closure while honoring [the constitution](../constitution.md) (client-only offline-friendly SPA, initial JS bundle ≤ 200 KB gzip, INP < 200 ms, WCAG 2.2 AA, strict CSP, and AGPL-3.0 compliance per [ADR 0007](0007-agpl-3-license.md)):

1. How to obtain, build, and maintain the `ocgcore` WebAssembly binary.
2. How to package, version, and deliver `cards.cdb` and Lua `CardScripts` without bloating initial downloads.
3. Where the engine-driven duel UI lives in `apps/web` and which solo modes M5 supports.
4. How to allow WebAssembly execution under the app's strict Content Security Policy.

## Decision

1. **Reproducible self-hosted Emscripten build in an ES module Web Worker:**
   Compile `edo9300/ygopro-core` (C++17 + Lua) to WebAssembly using a pinned Emscripten Docker/CI build (`-sENVIRONMENT=web,worker -sEXPORT_ES6=1 -sFORCE_FILESYSTEM=1`) in `packages/engine/wasm/` with a thin C/WASM bridge (`ygo_register_card`, `ygo_create_duel`, `ygo_new_card`, `ygo_start_duel`, `ygo_process`, `ygo_set_responsei`, `ygo_set_responseb`, `ygo_query_field_card`, `ygo_get_message`, `ygo_end_duel`). Instantiate `ocgcore.wasm` strictly inside a dedicated ES module Web Worker (`worker.format = 'es'` in `apps/web/vite.config.ts`) in `packages/engine`.
2. **Lazy per-card script delivery from R2 & in-memory card/token registration:**
   Extend `packages/card-data` (`sync-cards.yml`) to publish `cards.<version>.cdb`, a compact core Lua scripts bundle (`scripts/core.<scriptsVersion>.json`), and per-card Lua scripts (`scripts/<scriptsVersion>/c<id>.lua`) concurrently to Cloudflare R2 using independent `scriptsVersion` (`cardScriptsSha`). When `/duel` mounts, the worker fetches only the core bundle and scripts for the active deck (resolving `card.alias` to base `c<alias>.lua` scripts), caches them in Cache Storage / IndexedDB, and registers deck cards plus all `card.isToken` catalog entries in memory via `_ygo_register_card`.
3. **Dedicated lazy-loaded `/duel` route with Goldfish & Dummy Opponent modes:**
   Mount the rules-enforced duel UI on a lazy-loaded `/duel` route in `apps/web` (linked from the `AppShell` navbar and `/deck`), following M4 Sandbox board geometry via dedicated engine components (`DuelBoardView` for direct-on-board actions and live stats, `CardPreviewSidebar`, and native `<dialog>` modal overlays in `DuelPromptPanel`) and supporting both **Goldfish** (passive opponent) and **Dummy Opponent** (opponent holds a basic deck/monsters so targeting, destruction, and Battle Phase interactions can be tested).
4. **CSP `'wasm-unsafe-eval'` in `script-src`:**
   Add `'wasm-unsafe-eval'` to `script-src` in `apps/web/vite.config.ts` (`cloudflareHeadersPlugin`) and `apps/web/public/_headers`. Keep `'unsafe-eval'` forbidden. Maintain full AGPL-3.0 source-offer and attribution notices in `LEGAL.md`, the app footer, and `/duel`.

## Consequences

- (+) **Initial JS budget preserved:** Lazy-loading `/duel` and `packages/engine` keeps the initial JS bundle well under the ≤ 200 KB gzip budget (`apps/web` stays unaffected on `/`, `/cards`, and `/deck`).
- (+) **Deterministic, auditable WASM & AGPL-3.0 compliance:** Pinning the upstream `ygopro-core` commit and Emscripten toolchain in-repo guarantees reproducible builds and directly satisfies AGPL-3.0 corresponding-source obligations ([ADR 0007](0007-agpl-3-license.md)).
- (+) **Small network footprint & offline solo play:** Fetching only core scripts + active deck `c<id>.lua` files avoids downloading thousands of unused scripts upfront, while Cache Storage / IndexedDB + Workbox caching enable offline solo duels after first load.
- (+) **Main-thread responsiveness:** Isolating synchronous Lua script evaluation and WASM execution inside a Web Worker protects the < 200 ms INP budget.
- (+) **Focused CSP relaxation:** `'wasm-unsafe-eval'` permits WebAssembly compilation without enabling JavaScript `eval()` or `new Function()`.
- (−) **WASM cold-start size:** `ocgcore.wasm` (~1.2–1.8 MB gzip) still incurs a one-time download when opening `/duel` for the first time; mitigated by lazy loading, progress feedback, and persistent caching.
- (−) **CI build complexity:** Maintaining an Emscripten Docker/CI pipeline adds build-time overhead when updating `ygopro-core`, mitigated by caching the compiled WASM artifact per pinned upstream ref.

## Alternatives considered

- **Prebuilt third-party `ocgcore-wasm` npm package:** Rejected due to supply-chain trust, stale upstream tracking, and unclear corresponding-source guarantees under AGPL-3.0.
- **Single monolithic `CardScripts` archive downloaded on `/duel`:** Rejected because downloading all ~14,000+ Lua scripts upfront wastes bandwidth and slows first-duel startup on mobile.
- **Mounting the engine duel as a fourth tab inside `/deck`:** Rejected because `/deck` already hosts `Deck`, `Test Hand`, and `Sandbox`; a dedicated `/duel` route gives the full board + rules prompts + duel log clean viewport space and cleaner code splitting.
- **Route-scoped `_headers` rule for `'wasm-unsafe-eval'` only on `/duel`:** Rejected because Cloudflare Pages `_headers` rules with module Web Workers and SPA client-side navigation from `/` to `/duel` can inconsistently apply route-specific `script-src` headers across navigations; `'wasm-unsafe-eval'` in global `script-src` is safe because it does not enable JS `eval()`.
