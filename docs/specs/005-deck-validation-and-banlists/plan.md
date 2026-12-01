# Plan 005: Deck validation and banlists

- **Spec:** [spec.md](spec.md)
- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-30
- **Last updated:** 2026-11-30

## Technical approach

Implement a pure, data-oriented deck validator in `packages/deck-core`, extend `packages/card-data` to expose optional future-dated upcoming banlist changes (`FR-006`, `AC-3.3`), enforce ≥ 95% branch coverage and `< 5 ms` execution for a 75-card deck, and wire accessible validation summaries and banlist badges into `apps/web`.

### Data-oriented `FormatRules` & pure validator (`FR-001`, `FR-002`, `FR-003`, `FR-004`)

- `packages/deck-core/src/validation/formats.ts`:
  - Define `FormatRules`, `UpcomingBanlist`, `TCG_FORMAT_RULES`, and `OCG_FORMAT_RULES`.
  - Each `FormatRules` declares `id`, `mainMin` (`40`), `mainMax` (`60`), `extraMax` (`15`), `sideMax` (`15`), `maxCopies` (`3`), `allowedLegalities` (`['tcg', 'tcg-ocg']` for TCG; `['ocg', 'tcg-ocg']` for OCG), `banlistKey` (`'tcg' | 'ocg'`), and optional `upcomingBanlist`.
- `packages/deck-core/src/validation/validateDeck.ts`:
  - Pure `validateDeck(deck, cardIndex, formatRules): ValidationResult` returning `{ valid: boolean; issues: ValidationIssue[] }`, where `valid` is `true` iff no issue has `severity === 'error'`.
  - Emit typed `ValidationIssue` entries with `severity: 'error' | 'warning'`, `code`, `cardIds`, `messageKey`, and `params` (no hard-coded prose in `deck-core`, `FR-004`):
    1. **Zone sizes (`AC-1.1`, `AC-1.2`):** `main-size` (when `< mainMin` or `> mainMax`), `extra-size` (`> extraMax`), `side-size` (`> sideMax`).
    2. **Unknown passcodes (`FR-003`):** `unknown-card` (`severity: 'warning'`) for passcodes missing from `cardIndex`.
    3. **Tokens & wrong zones (`AC-4.1`, `FR-003`):** `unplayable-card` (`severity: 'error'`) when `card.isToken` is `true`; `wrong-zone` (`severity: 'error'`) when an Extra Deck frame card is in `main`, or a Main Deck card is in `extra` (Side accepts both).
    4. **Format legality (`AC-3.2`):** `format-illegal` (`severity: 'error'`) when `!formatRules.allowedLegalities.includes(card.formatLegality)`.
    5. **Strict printed-name copy limit & banlist (`AC-2.1`, `AC-2.2`, `AC-2.3`, `AC-3.1`):**
       - Group all deck copies across `main + extra + side` by `effectivePrintedName(card)`: if `card.alias !== null` and `aliasCard?.name === card.name`, use the shared printed `card.name` (alternate artworks share copy count and banlist status); if `aliasCard?.name !== card.name` ("always treated as" cards), count independently under `card.name`.
       - Emit `copy-limit` when total copies exceed `formatRules.maxCopies` (`3`).
       - Check banlist status (`card.banlist[formatRules.banlistKey]`): emit `forbidden` if `'forbidden'` (0 allowed), or `limit-exceeded` if `'limited'` with `> 1` copy or `'semi-limited'` with `> 2` copies.
    6. **Upcoming banlist warnings (`AC-3.3`, `FR-006`):**
       - When `formatRules.upcomingBanlist` is present, compare each card's current status (`card.banlist[banlistKey]`) against its upcoming status (resolved by printed name / card ID). If it changes, emit `banlist-upcoming-change` (`severity: 'warning'`) with `currentStatus`, `upcomingStatus`, and `effectiveDate`.

### Upcoming banlist pipeline extension (`FR-006`, `AC-3.3`)

- Extend `packages/card-data/src/banlist/parser.ts`:
  - Parse dated section headers (`!YYYY.MM.DD` or `!YYYY.MM`) in `0TCG.lflist.conf` and `1OCG.lflist.conf`.
  - Compare section date against `referenceDate` (defaulting to current UTC date in pipeline, injectable in tests): select the latest section `<= referenceDate` as active, and if a section `> referenceDate` exists, extract it as `upcoming` (`{ effectiveDate, overridesByName }`) keyed by printed card name (preserving the strict printed-name rule).
- Extend `CardManifest` / `CardsPayload` in `packages/deck-core/src/manifest.ts` and `packages/card-data/src/publish/validate.ts` with optional `upcomingBanlist?: { tcg?: UpcomingBanlist; ocg?: UpcomingBanlist }` so existing fixtures and payloads remain backward-compatible and `cards.json` stays well within the 2.5 MB compressed budget.

### Performance, coverage & UI integration (`FR-004`, `FR-005`, `AC-6.1`, `NFR-001`, `NFR-002`)

- Add `packages/deck-core/src/validation/**/*.ts` threshold `{ branches: 95, lines: 95, functions: 95, statements: 95 }` to `vitest.config.ts` (`NFR-002`).
- Add a Vitest benchmark/timing test asserting a 75-card deck validates in `< 5 ms` (`NFR-001`).
- In `apps/web`:
  - `apps/web/src/lib/messages.ts`: map `ValidationIssue.messageKey` + `params` to human-readable English strings (ready for future i18n in M7).
  - `apps/web/src/components/BanlistBadge.tsx`: shared badge (`0` Forbidden, `1` Limited, `2` Semi-Limited) rendered in both `card-search` (`UX notes`) and `deck-editor`.
  - `apps/web/src/features/deck-editor/components/ValidationPanel.tsx`: validity badge, issue list (errors + warnings including `banlist-upcoming-change`), `aria-live="polite"` summary, and focus/click handler that highlights offending cards in the editor (`AC-6.1`, `FR-005`).

## Affected modules

| Path                                                     | Role                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------- |
| `packages/deck-core/src/manifest.ts`                     | Optional `upcomingBanlist` metadata on `CardsPayload` / `CardManifest`    |
| `packages/deck-core/src/validation/formats.ts`           | `FormatRules`, `TCG_FORMAT_RULES`, `OCG_FORMAT_RULES`, `UpcomingBanlist`  |
| `packages/deck-core/src/validation/validateDeck.ts`      | Pure `validateDeck` function & typed `ValidationIssue` / `ValidationCode` |
| `packages/deck-core/src/validation/validateDeck.test.ts` | Table-driven unit tests (≥ 95% branch coverage) + `< 5 ms` 75-card test   |
| `packages/card-data/src/banlist/parser.ts`               | Active vs future-dated (`> referenceDate`) LFLists section parser         |
| `packages/card-data/src/publish/validate.ts`             | Zod validation for optional `upcomingBanlist`                             |
| `vitest.config.ts`                                       | Enforce ≥ 95% branch coverage on `packages/deck-core/src/validation/`     |
| `apps/web/src/lib/messages.ts`                           | Message formatter from `messageKey` + `params`                            |
| `apps/web/src/components/BanlistBadge.tsx`               | Shared banlist icon/badge for `card-search` and `deck-editor`             |
| `apps/web/src/features/deck-editor/components/`          | Validity badge, `aria-live` summary, and clickable/focusable issue list   |

## Data models and types

```ts
export type ValidationSeverity = 'error' | 'warning';

export type ValidationCode =
  | 'main-size'
  | 'extra-size'
  | 'side-size'
  | 'copy-limit'
  | 'forbidden'
  | 'limit-exceeded'
  | 'format-illegal'
  | 'wrong-zone'
  | 'unplayable-card'
  | 'unknown-card'
  | 'banlist-upcoming-change';

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: ValidationCode;
  cardIds: number[];
  messageKey: string;
  params: Record<string, string | number>;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface UpcomingBanlist {
  effectiveDate: string;
  changesByName: Record<string, BanlistStatus>;
}

export interface FormatRules {
  id: DeckFormat;
  mainMin: number;
  mainMax: number;
  extraMax: number;
  sideMax: number;
  maxCopies: number;
  allowedLegalities: ReadonlyArray<FormatLegality>;
  banlistKey: 'tcg' | 'ocg';
  upcomingBanlist?: UpcomingBanlist;
}
```

## Interfaces and contracts

- `validateDeck(deck: Deck, cardIndex: ReadonlyMap<number, Card>, formatRules: FormatRules): ValidationResult`
- `formatValidationMessage(issue: ValidationIssue): string` (in `apps/web/src/lib/messages.ts`)

## Test plan

| Acceptance / NFR   | Automated verification                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `AC-1.1`, `AC-1.2` | Table-driven unit tests for `main-size` (`< 40`, `> 60`), `extra-size` (`> 15`), `side-size`       |
| `AC-2.1`..`AC-2.3` | Unit tests for 3-copy limit, alternate-art `alias` sharing, and "always treated as" independence   |
| `AC-3.1`, `AC-3.2` | Unit tests for `forbidden`, `limit-exceeded` (1/2), and `format-illegal` (`ocg`/`prerelease`)      |
| `AC-3.3`, `FR-006` | Unit tests in `card-data` (dated LFList parsing) and `deck-core` (`banlist-upcoming-change` warn)  |
| `AC-4.1`, `FR-003` | Unit tests for `wrong-zone`, `unplayable-card` (Token), and `unknown-card` warning                 |
| `AC-5.1`           | Unit test verifying valid 40/15/15 deck returns `{ valid: true, issues: [] }`                      |
| `AC-6.1`, `FR-005` | Component test verifying human-readable issue list, `aria-live`, and focus-to-highlight card state |
| `NFR-001`          | Vitest timing assertion verifying 75-card validation completes in `< 5 ms`                         |
| `NFR-002`          | `pnpm test:coverage` enforcing ≥ 95% branch coverage on `packages/deck-core/src/validation/`       |

## Risks and mitigations

| Risk                                                                  | Mitigation                                                                                    |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Upstream LFLists headers use inconsistent date formats                | Parse `YYYY.MM.DD` and `YYYY.MM` defensively; ignore unparseable future dates without failing |
| `alias` chains or missing alias targets in partial fixture subsets    | Guard `cardIndex.get(card.alias)` cleanly and fall back to `card.name` without throwing       |
| ≥ 95% branch coverage threshold fails on defensive unreachable checks | Keep validator branches concise and cover every error/warning branch in table-driven tests    |

## Rollout

1. Implement `card-data` upcoming banlist parser extension + `deck-core` validator with ≥ 95% branch coverage.
2. Integrate `BanlistBadge` in `card-search` and `ValidationPanel` in `deck-editor` (`004`).
3. Verify `pnpm check` (`lint`, `typecheck`, `test:coverage`) and `pnpm e2e`.
4. Update `spec.md`, `plan.md`, and `docs/specs/README.md` status to `Implemented`.

## ADRs

- [ADR 0005: Card data sources](../../adr/0005-card-data-sources.md)
- [ADR 0008: State and persistence](../../adr/0008-state-and-persistence.md)
- [ADR 0009: UI styling and accessibility](../../adr/0009-ui-styling-and-a11y.md)
- [ADR 0010: Testing tooling](../../adr/0010-testing-tooling.md)
