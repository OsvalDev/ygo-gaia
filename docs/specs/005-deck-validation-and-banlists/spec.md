# Spec 005: Deck validation and banlists

- **Status:** Draft
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23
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
- **AC-2.1:** Given more than 3 cards with the same name across Main+Extra+Side, when validated, then a `copy-limit` error lists the card.
- **AC-2.2:** Given two cards with different passcodes but linked by `alias` (same name), when counted, then they share the same limit.
- **AC-3.1:** Given a Forbidden card, when validated, then a `forbidden` error is produced; given a Limited card with 2 copies or a Semi-Limited card with 3, then a `limit-exceeded` error with the allowed number.
- **AC-4.1:** Given a card of the wrong zone type (e.g. a Fusion monster in Main), when validated, then a `wrong-zone` error is produced.
- **AC-5.1:** Given a valid deck, when validated, then the result is `valid: true` with no errors.
- **AC-6.1:** Given any error, when displayed, then the UI shows a human-readable message and focusing the error highlights the offending cards.

## Functional requirements

- **FR-001:** `validateDeck(deck, cardIndex, format): ValidationResult` is a pure function returning a list of typed issues (`severity`, `code`, `cardIds`, `message data`).
- **FR-002:** Formats: TCG and OCG, each with its own banlist data from [spec 002](../002-card-data-pipeline/spec.md). Banlist status values: `forbidden` (0), `limited` (1), `semi-limited` (2), `unlimited` (3).
- **FR-003:** Unknown passcodes produce a `unknown-card` warning, not an error.
- **FR-004:** Messages are produced from i18n keys, not hard-coded strings in the core.
- **FR-005:** The UI shows a validity badge and an issue list; screen readers get the summary through a live region.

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

- Show warnings for cards whose banlist status changes in the next update?
