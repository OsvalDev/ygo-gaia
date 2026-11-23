# Architecture overview

**Status:** Accepted · **Owner:** OsvalDev · **Created:** 2026-11-23 · **Last updated:** 2026-11-23

## System context

```mermaid
flowchart LR
    User["Player"] --> App["DeckForge SPA"]
    App --> CDN["Cloudflare R2: card data + images"]
    Upstream["BabelCDB, LFLists, YGOPRODeck API"] --> Pipeline["GitHub Actions pipeline"]
    Pipeline --> CDN
    Pipeline --> Pages["Cloudflare Pages: app"]
    Pages --> App
```

## Containers

```mermaid
flowchart TD
    subgraph Browser
        Web["apps/web: React UI"]
        Core["packages/deck-core: rules, codecs, math"]
        Worker["Web Worker: engine (ocgcore-wasm)"]
        IDB[("IndexedDB via Dexie")]
        Web --> Core
        Web --> Worker
        Web --> IDB
    end
    Web -->|"fetch manifest, cards.json, images"| R2["Cloudflare R2"]
```

## Card-data update flow

```mermaid
sequenceDiagram
    participant GA as GitHub Action (daily)
    participant Up as Upstream sources
    participant R2 as Cloudflare R2
    participant App as Browser
    GA->>Up: pull BabelCDB, LFLists, API metadata
    GA->>GA: normalize, validate, hash
    GA->>R2: upload cards.json, new WebP images, manifest.json
    App->>R2: GET manifest.json
    alt version changed
        App->>R2: GET cards.json
        App->>App: store in IndexedDB keyed by version
    end
```

## Monorepo layout

```text
.
├── apps/web                 # React 19 + Vite SPA
│   └── src/features/*       # feature-based modules
├── packages/
│   ├── deck-core            # pure TS domain logic
│   ├── card-data            # Node sync/build pipeline
│   └── engine               # ocgcore-wasm wrapper (future)
├── docs/                    # SDD documentation
└── .github/                 # CI and templates
```

## Dependency rules

- `apps/web` → `deck-core`, `engine`, shared types.
- `deck-core` depends on nothing in the repo except shared card types; it never imports React, DOM or storage.
- `card-data` only runs in Node/CI and produces artifacts consumed by the web app through the manifest.
- `engine` runs in a Web Worker and communicates through a typed message protocol.
- Enforced with lint rules (import boundaries) in CI.
