# Tasks 006: Deck import and export

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-11-30

| ID    | Task                                                                                                                                                     | Covers                               | Estimate | Status |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | -------- | ------ |
| T-001 | Implement pure `parseYdk` / `serializeYdk` (BOM, CRLF, comments, 256 KB & 200-per-zone limits, uint32 range) in `packages/deck-core` + unit tests        | FR-001, FR-002, FR-004, AC-1.1..1.2  | S        | [x]    |
| T-002 | Implement pure `parseYdke` / `serializeYdke` (isomorphic `Uint8Array` base64 + little-endian uint32, strict validation) in `packages/deck-core` + tests  | FR-001, FR-003, FR-004, AC-2.1, AC-5 | M        | [x]    |
| T-003 | Implement `encodeShareFragment`, `decodeShareFragment`, and `analyzeImportedPasscodes` in `packages/deck-core` + unit tests                              | FR-006, AC-4.1, AC-6.1               | S        | [x]    |
| T-004 | Install `fast-check` and add property-based round-trip + arbitrary-input never-throws fuzz tests for YDK and YDKE                                        | AC-3.1, AC-5.1, AC-5.2, NFR-001      | S        | [x]    |
| T-005 | Build accessible Radix import dialog (`.ydk` file picker, paste `.ydk`/`ydke://`, preview with unknown-passcode report & `005` validation, apply modes)  | FR-005, FR-007, AC-4.1, NFR-002      | M        | [x]    |
| T-006 | Add page-level `.ydk` file drag-and-drop, export buttons (`.ydk` download, copy `ydke://`, copy share link), and `#deck=` fragment loader on `/deck`     | FR-005, FR-006, AC-6.1               | M        | [x]    |
| T-007 | Add Playwright E2E + `@axe-core/playwright` suite (`deck-import-export.spec.ts`) covering `.ydk` import, unknown cards, export, and share-link roundtrip | AC-1.1..AC-6.1, NFR-002              | M        | [x]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
