# Tasks 005: Deck validation and banlists

- **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
- **Last updated:** 2026-11-30

| ID    | Task                                                                                                                                                            | Covers                         | Estimate | Status |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------- | ------ |
| T-001 | Define `FormatRules`, `TCG_FORMAT_RULES`, `OCG_FORMAT_RULES`, `UpcomingBanlist`, and `ValidationIssue` types in `packages/deck-core`                            | FR-001, FR-002, FR-004         | S        | [x]    |
| T-002 | Implement pure `validateDeck` (sizes, printed-name copy limit + `alias` rules, banlist, format legality, zones, Tokens, unknown cards, upcoming warnings)       | FR-001..FR-004, FR-006, AC-1.. | M        | [x]    |
| T-003 | Add table-driven validator unit tests, `< 5 ms` 75-card timing test, and ≥ 95% branch coverage threshold in `vitest.config.ts`                                  | AC-1.1..AC-5.1, NFR-001..002   | M        | [x]    |
| T-004 | Extend `packages/card-data` LFLists parser, `CardsPayload`/`CardManifest` types, and Zod validator for optional future-dated `upcomingBanlist` sections + tests | FR-006, AC-3.3                 | M        | [x]    |
| T-005 | Add i18n message formatter (`apps/web/src/lib/messages.ts`) and shared `BanlistBadge` component wired into `card-search` results and detail dialog              | FR-004, UX notes               | S        | [x]    |
| T-006 | Build accessible `ValidationPanel` (validity badge, `aria-live="polite"` summary, issue list with focus/click card highlighting) in `deck-editor` + tests       | FR-005, AC-6.1                 | M        | [x]    |
| T-007 | Verify `pnpm check`, `pnpm build`, and `pnpm e2e` with validation flows (`TCG`/`OCG` switching, error highlighting, upcoming banlist warning)                   | AC-1.1..AC-6.1, NFR-001..002   | S        | [x]    |

Estimates: S (<½ day), M (≤1 day), L (≤2 days). Split anything larger.
Status: `[ ]` todo, `[~]` in progress, `[x]` done.
