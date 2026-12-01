# Plan 006: Deck import and export

- **Spec:** [spec.md](spec.md)
- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-30
- **Last updated:** 2026-11-30

## Technical approach

Implement pure, untrusted-input-safe `.ydk`, `ydke://`, and share-URL codecs in `packages/deck-core`, verify round-trip and fuzz invariants with `fast-check`, and expose an accessible import preview + export/share workflow in `apps/web`.

### Pure codecs in `packages/deck-core` (`FR-001`..`FR-004`, `FR-006`, `AC-1.1`..`AC-5.2`)

- Shared limits (`FR-004`, `AC-5.2`):
  - `MAX_DECK_INPUT_BYTES = 256 * 1024` (256 KB).
  - `MAX_CARDS_PER_ZONE = 200`.
  - Valid passcode range: integer `1 <= code <= 0xffffffff` (uint32, rejecting `0`, negative, `NaN`, or `> 4294967295`).
  - Typed `CodecError`: `{ code: 'input-too-large' | 'zone-limit-exceeded' | 'invalid-syntax' | 'invalid-passcode' | 'invalid-base64' | 'invalid-share-url'; messageKey: string; line?: number }`.
- `packages/deck-core/src/codecs/ydk.ts`:
  - `parseYdk(raw: string): Result<ParsedDeckLists, CodecError>`:
    - Enforce UTF-8 byte length ≤ 256 KB before splitting.
    - Strip optional UTF-8 BOM (`\uFEFF`), handle `\r\n` and `\n`, trim whitespace, skip blank lines and `#...` comments (except `#main` and `#extra`), and recognize `#main`, `#extra`, `!side` section markers (`AC-1.1`, `AC-1.2`).
    - Reject non-numeric lines or out-of-range passcodes with `invalid-passcode` / `invalid-syntax`, and enforce ≤ 200 passcodes per zone (`AC-5.1`, `AC-5.2`).
  - `serializeYdk(deck: DeckLists): string`:
    - Emit `#created by YGO Gaia`, `#main`, `#extra`, `!side`, one passcode per line (`FR-002`).
- `packages/deck-core/src/codecs/ydke.ts`:
  - `parseYdke(raw: string): Result<ParsedDeckLists, CodecError>`:
    - Enforce byte length ≤ 256 KB before decoding.
    - Verify `ydke://` prefix and exact 3 exclamation-delimited base64 segments (`ydke://<main>!<extra>!<side>!`).
    - Decode each segment with strict base64 validation, verify decoded byte length is divisible by 4 and `byteLength / 4 <= 200`, read little-endian `uint32` passcodes (`DataView.getUint32(offset, true)`), and validate uint32 range (`AC-2.1`, `AC-5.1`).
  - `serializeYdke(deck: DeckLists): string`:
    - Encode `main`, `extra`, and `side` as little-endian `uint32` byte arrays in standard base64 (`ydke://<main>!<extra>!<side>!`, `FR-003`).
- `packages/deck-core/src/codecs/shareUrl.ts`:
  - `encodeShareFragment(deck: DeckLists): string`: produces `#deck=${encodeURIComponent(serializeYdke(deck))}` so chat apps (Discord, WhatsApp) do not truncate on `!`, `+`, `/`, or `=`, and the deck payload never leaves the browser (`FR-006`, `AC-6.1`).
  - `decodeShareFragment(hash: string): Result<ParsedDeckLists, CodecError>`: safely extracts and decodes the `#deck=` fragment.
- Unknown passcode reporting (`AC-4.1`):
  - `analyzeImportedPasscodes(lists: ParsedDeckLists, cardIndex: ReadonlyMap<number, Card>): ImportReport` returning counts per zone and deduplicated `unknownPasscodes: number[]`. Unknown passcodes are kept in the imported deck and flagged rather than dropped.

### Property-based & fuzz testing (`NFR-001`, `AC-3.1`, `AC-5.1`, `AC-5.2`)

- Add `fast-check` as a devDependency at the root/workspace for `deck-core` tests:
  - Round-trip property (`AC-3.1`): for arbitrary valid `main`/`extra`/`side` passcode arrays (0–200 items each, uint32 `1..0xffffffff`), `parseYdk(serializeYdk(d))` and `parseYdke(serializeYdke(d))` equal `d`.
  - Robustness property (`NFR-001`, `AC-5.1`, `AC-5.2`): `parseYdk(anyString)` and `parseYdke(anyString)` never throw on arbitrary strings and always return a typed `Result`.

### Accessible UI workflow (`FR-005`, `FR-007`, `NFR-002`, `AC-4.1`, `AC-6.1`)

- `apps/web/src/features/deck-editor/components/ImportExportDialog.tsx` (Radix UI `Dialog`):
  - **Import:** file picker (`.ydk`, enforcing 256 KB file size check before reading text), page-level drag-and-drop for `.ydk` files, and paste textarea accepting `.ydk` or `ydke://` (`FR-005`).
  - **Preview & immediate validation (`UX notes`, `NFR-002`):** before mutating any saved deck, show an accessible summary (`aria-live="polite"`) with Main/Extra/Side counts, unknown passcodes (`AC-4.1`), and immediate `validateDeck` issues (`005`). Let the user choose **Create new deck** or **Replace active deck**.
  - **Export & Share:** download `.ydk`, copy `ydke://` to clipboard, and **Copy share link** (`origin + /deck + #deck=...`, `AC-6.1`) with accessible confirmation feedback.
  - On `/deck` mount, check `window.location.hash` via `decodeShareFragment` and open the import preview if a valid `#deck=` payload is present (clearing or preserving hash cleanly).
  - Never render any imported string or filename via `dangerouslySetInnerHTML` (`FR-007`).

## Affected modules

| Path                                                   | Role                                                                          |
| ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `package.json`                                         | Add `fast-check` devDependency for property-based codec tests                 |
| `packages/deck-core/src/codecs/ydk.ts`                 | `parseYdk`, `serializeYdk`, shared size/zone limits                           |
| `packages/deck-core/src/codecs/ydke.ts`                | `parseYdke`, `serializeYdke` (little-endian uint32 + standard base64)         |
| `packages/deck-core/src/codecs/shareUrl.ts`            | `encodeShareFragment`, `decodeShareFragment`, `analyzeImportedPasscodes`      |
| `packages/deck-core/src/codecs/codecs.test.ts`         | Unit + `fast-check` round-trip and fuzz tests                                 |
| `packages/deck-core/src/index.ts`                      | Re-export codec functions and types                                           |
| `apps/web/src/features/deck-editor/components/`        | Import/export Radix dialog, page `.ydk` dropzone, preview, export/share tools |
| `apps/web/src/features/deck-editor/DeckEditorPage.tsx` | Handle `#deck=` URL fragment on load and page-level `.ydk` file drop          |
| `apps/web/e2e/deck-import-export.spec.ts`              | Playwright E2E + `@axe-core/playwright` suite for import, export, share link  |

## Data models and types

```ts
export interface DeckLists {
  main: number[];
  extra: number[];
  side: number[];
}

export interface ImportReport {
  lists: DeckLists;
  unknownPasscodes: number[];
}

export type CodecErrorCode =
  | 'input-too-large'
  | 'zone-limit-exceeded'
  | 'invalid-syntax'
  | 'invalid-passcode'
  | 'invalid-base64'
  | 'invalid-share-url';

export interface CodecError {
  code: CodecErrorCode;
  messageKey: string;
  line?: number;
}
```

## Interfaces and contracts

- `parseYdk(raw: string): Result<DeckLists, CodecError>`
- `serializeYdk(deck: DeckLists): string`
- `parseYdke(raw: string): Result<DeckLists, CodecError>`
- `serializeYdke(deck: DeckLists): string`
- `encodeShareFragment(deck: DeckLists): string`
- `decodeShareFragment(hash: string): Result<DeckLists, CodecError>`
- `analyzeImportedPasscodes(lists: DeckLists, cardIndex: ReadonlyMap<number, Card>): ImportReport`

## Test plan

| Acceptance / NFR    | Automated verification                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| `AC-1.1`, `AC-1.2`  | Unit tests for `.ydk` `#main`/`#extra`/`!side`, comments, blank lines, CRLF, and UTF-8 BOM         |
| `AC-2.1`            | Unit tests for `ydke://` base64 little-endian uint32 decoding                                      |
| `AC-3.1`, `NFR-001` | `fast-check` round-trip tests for both YDK and YDKE + arbitrary-string fuzzing (never throws)      |
| `AC-4.1`            | Unit + component tests verifying unknown passcodes import cleanly and appear in the import report  |
| `AC-5.1`, `AC-5.2`  | Unit tests for bad base64, non-numeric lines, out-of-range passcodes, > 256 KB, > 200 per zone     |
| `AC-6.1`, `FR-006`  | Unit test for safe URL fragment encoding + Playwright E2E opening a copied share link              |
| `FR-005`, `NFR-002` | Component + Playwright `@axe-core/playwright` tests for file picker, paste, preview, and live text |

## Risks and mitigations

| Risk                                                           | Mitigation                                                                          |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `btoa`/`atob` differences between Node, jsdom, and browsers    | Implement pure `Uint8Array` ↔ base64 helpers in `deck-core` with no DOM/Node APIs.  |
| Large or crafted `.ydk` / `ydke://` input causes memory spikes | Check byte length (`<= 256 KB`) and zone counts (`<= 200`) before full decoding.    |
| Chat apps truncate share URLs containing `!`, `+`, `/`, or `=` | Always `encodeURIComponent` the `ydke://` payload inside the `#deck=` URL fragment. |

## Rollout

1. Implement pure codecs + `fast-check` property tests in `packages/deck-core`.
2. Wire import preview, `.ydk` drop/picker, export, and `#deck=` share-link loading into `deck-editor` (`004`) with immediate validation (`005`).
3. Verify `pnpm check`, `pnpm build`, and `pnpm e2e`.
4. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0003: Client-only architecture](../../adr/0003-client-only-architecture.md)
- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
