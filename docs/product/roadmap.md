# Roadmap

**Last updated:** 2026-11-30

```mermaid
flowchart LR
    M0["M0 Foundations"] --> M1["M1 Data + search"]
    M1 --> M2["M2 Deck editor + engine spike"]
    M2 --> M3["M3 Test hand"]
    M3 --> M4["M4 Sandbox"]
    M4 --> M5["M5 Engine solo"]
    M5 --> M6["M6 AI opponent"]
    M6 --> M7["M7 Cloud, PWA polish, i18n"]
```

| Milestone            | Specs                                                                                                                                             | Exit criteria                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0 Foundations**   | [001](../specs/001-project-foundations/spec.md)                                                                                                   | Monorepo builds; CI green; hello-world deployed to Cloudflare Pages.                                                                                            |
| **M1 Data + search** | [002](../specs/002-card-data-pipeline/spec.md), [003](../specs/003-card-search-and-filters/spec.md)                                               | Daily pipeline publishes versioned data and WebP images; search meets the 50 ms budget; basic app-shell Service Worker enables offline reload.                  |
| **M2 Deck editor**   | [004](../specs/004-deck-editor/spec.md), [005](../specs/005-deck-validation-and-banlists/spec.md), [006](../specs/006-deck-import-export/spec.md) | Build, validate, save, back up, import and export decks offline, fully keyboard operable. Ends with a 1-day `ocgcore-wasm` technical spike to de-risk M5 early. |
| **M3 Test hand**     | [007](../specs/007-test-hand-and-probabilities/spec.md)                                                                                           | Draw hands and compute exact/approximate probabilities (including overlapping groups); results verified against known values.                                   |
| **M4 Sandbox**       | [008](../specs/008-sandbox-board/spec.md)                                                                                                         | Manual board to move cards without rules enforcement.                                                                                                           |
| **M5 Engine solo**   | [009](../specs/009-engine-solo-mode/spec.md)                                                                                                      | ocgcore-wasm runs a solo duel in a Web Worker with real card scripts.                                                                                           |
| **M6 AI opponent**   | [010](../specs/010-ai-opponent/spec.md)                                                                                                           | An opponent that plays legal, non-trivial moves.                                                                                                                |
| **M7 Extras**        | TBD (new specs)                                                                                                                                   | Optional accounts and cloud sync, full PWA install polish, Spanish localization.                                                                                |

Milestones M0–M3 deliver the core product. M4–M6 are higher risk and are re-evaluated after the M2 engine spike and M3.
