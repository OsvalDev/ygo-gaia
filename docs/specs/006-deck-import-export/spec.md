# Spec 006: Deck import and export

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30
- **Milestone:** M2

## Summary

Parse and serialize `.ydk` and `ydke://` formats, with safe handling of untrusted input, clipboard integration and a shareable URL.

## Motivation

Compatibility with EDOPro, YGO Omega and Dueling Nexus lets players bring their decks in and out.

## User stories

- **US-1:** As a player, I want to import a `.ydk` file from my simulator.
- **US-2:** As a player, I want to paste a `ydke://` link to load a deck.
- **US-3:** As a player, I want to export my deck as `.ydk` or `ydke://` and copy a share link.

## Acceptance criteria

- **AC-1.1:** Given a `.ydk` file with `#main`, `#extra`, `!side` sections, when imported, then the three zones are populated in order.
- **AC-1.2:** Given a `.ydk` with comments, blank lines, Windows line endings or a BOM, when imported, then it parses correctly.
- **AC-2.1:** Given a valid `ydke://` URL, when imported, then main, extra and side are decoded from base64 little-endian uint32 arrays.
- **AC-3.1:** Given any deck, when serialized and parsed again, then the result equals the original (round-trip property, for both formats).
- **AC-4.1:** Given passcodes not present in the card data, when importing, then the deck still imports and lists the unknown passcodes in a report.
- **AC-5.1:** Given malformed input (bad base64, non-numeric lines, passcodes out of range), when importing, then a typed error is returned and nothing is applied.
- **AC-5.2:** Given an input larger than the limit, when importing, then it is rejected before parsing.
- **AC-6.1:** Given a deck, when I choose "Copy link", then a URL containing the `ydke://` payload is copied and opening it loads the deck.

## Functional requirements

- **FR-001:** `parseYdk`, `serializeYdk`, `parseYdke`, `serializeYdke` pure functions in `deck-core` returning typed results.
- **FR-002:** YDK output starts with `#created by YGO Gaia`, then `#main`, `#extra`, `!side`, one passcode per line.
- **FR-003:** YDKE output is `ydke://<main>!<extra>!<side>!` with standard base64.
- **FR-004:** Input limits: max 256 KB file and at most 200 passcodes per zone before rejecting; passcodes must be integers in the valid uint32 range.
- **FR-005:** File picker, drag-and-drop of a file onto the page and paste support, with an import preview and report before replacing or creating a deck.
- **FR-006:** The share link carries the deck in the URL fragment (`#`) so it is never sent to a server, encoding the `ydke://` payload safely (`encodeURIComponent` or base64url) so chat apps (Discord, WhatsApp) do not truncate links on `!`, `+`, `/` or `=`.
- **FR-007:** Imported data is never rendered as HTML.

## Non-functional requirements

- **NFR-001:** Property-based tests (fast-check) for round-trip and for never throwing on arbitrary input.
- **NFR-002:** Import preview is accessible and announced.

## Out of scope

- Other formats (e.g. Dueling Book, text lists with card names): future work.

## Dependencies

- [Spec 004](../004-deck-editor/spec.md), [spec 005](../005-deck-validation-and-banlists/spec.md).

## UX notes

- After import, show validation results from spec 005 immediately.

## Open questions

- None (resolved: plain-text card-name import remains out of scope for M2).
