# Spec 005: Deck validation and banlists

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30
- **Milestone:** M2

## Summary

Pure validation of a deck against format rules (size, copy limits, banlists) with clear, actionable messages. Lives in `packages/deck-core`.

## Motivation

Newcomers and competitive players both need to know why a deck is illegal and how to fix it.

## User stories

- **US-1:** As a builder, I want to choose TCG or OCG and see the right banlist.
- **US-2:** As a builder, I want clear errors that point to the offending cards.
- **US-3:** As a newcomer, I want suggestions on how to fix errors.

## Acceptance criteria

- **AC-1.1:** Given Main < 40 or > 60 cards, when validated, then an error `main-size` is produced with the current count.
- **AC-1.2:** Given Extra > 15 or Side > 15, when validated, then `extra-size` or `side-size` errors are produced.
- **AC-2.1:** Given more than 3 cards with the same **printed card name** across Main+Extra+Side, when validated, then a `copy-limit` error lists the card.
- **AC-2.2:** Given two cards with different passcodes that are alternate artworks of the same card (`alias` points to a card with the exact same printed name), when counted and checked against the banlist, then they share the same 3-copy limit and banlist status.
- **AC-2.3:** Given card Y whose text states it is "always treated as" card X (different printed name, even if BabelCDB sets `alias`), when validated, then card Y is counted independently by its own printed name for both the 3-copy limit and banlist status.
- **AC-3.1:** Given a Forbidden card, when validated, then a `forbidden` error is produced; given a Limited card with 2 copies or a Semi-Limited card with 3, then a `limit-exceeded` error with the allowed number.
- **AC-3.2:** Given a card whose `formatLegality` (`ot`) does not allow the selected format (e.g. an OCG-only or prerelease card in TCG format), when validated, then a `format-illegal` error is produced.
- **AC-3.3:** Given an upcoming banlist update exists for the selected format (a future-dated list in LFLists) and a card in the deck changes banlist status in that update, when validated, then a `banlist-upcoming-change` warning (not an error) is produced with the current status, upcoming status, and effective date; when no upcoming update exists, no such warning is produced.
- **AC-4.1:** Given a card of the wrong zone type (e.g. a Fusion monster in Main), when validated, then a `wrong-zone` error is produced; given a Token or unplayable card, then an `unplayable-card` error is produced.
- **AC-5.1:** Given a valid deck, when validated, then the result is `valid: true` with no errors.
- **AC-6.1:** Given any error, when displayed, then the UI shows a human-readable message and focusing the error highlights the offending cards.

## Functional requirements

- **FR-001:** `validateDeck(deck, cardIndex, formatRules): ValidationResult` is a pure function driven by a data-oriented `FormatRules` config (so future formats such as Master Duel, GOAT or Edison only require adding data) returning typed issues (`severity`, `code`, `cardIds`, `message data`).
- **FR-002:** Initial formats: TCG and OCG, each with its own banlist data and allowed `formatLegality` (`ot`) from [spec 002](../002-card-data-pipeline/spec.md). Banlist status values: `forbidden` (0), `limited` (1), `semi-limited` (2), `unlimited` (3), evaluated strictly by printed card name.
- **FR-003:** Unknown passcodes produce an `unknown-card` warning, not an error. Tokens (`isToken: true`) produce an `unplayable-card` error.
- **FR-004:** Messages are produced from i18n keys, not hard-coded strings in the core.
- **FR-005:** The UI shows a validity badge and an issue list; screen readers get the summary through a live region.
- **FR-006:** Extend `card-data` LFLists parsing and `FormatRules` to detect and expose an optional future-dated upcoming banlist section (effective date + status overrides) per format when present upstream. `validateDeck` emits a `banlist-upcoming-change` warning for any deck card whose status changes in that upcoming list without marking the deck invalid.

## Non-functional requirements

- **NFR-001:** Validation of a 75-card deck completes in < 5 ms.
- **NFR-002:** ≥ 95% branch coverage of the validator with table-driven tests.

## Out of scope

- Custom or historical banlists beyond the current ones (possible future work).
- Genesys or other special formats.

## Dependencies

- [Spec 002](../002-card-data-pipeline/spec.md), [spec 004](../004-deck-editor/spec.md).

## UX notes

- Banlist icons on cards (forbidden, limited, semi-limited) appear in search and in the editor.

## Open questions

- None (resolved: upcoming banlist changes emit a `banlist-upcoming-change` warning when future-dated LFLists data is present).
