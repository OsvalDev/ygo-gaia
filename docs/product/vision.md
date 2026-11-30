# Vision

**Status:** Accepted · **Owner:** OsvalDev · **Created:** 2026-11-23 · **Last updated:** 2026-11-30

**YGO Gaia** is an unofficial, non-commercial fan project. No domain logic depends on the brand name, and the project avoids official logos and full Konami trademarks.

## Problem

Existing simulators (EDOPro, YGO Omega, Dueling Nexus, Fuwalab) are focused on duelling and often require installation. Deck building and theorycrafting are secondary: slow search, limited statistics, awkward sharing. There is little that is fast, installation-free and focused on building and testing decks alone.

## Users

| Persona                       | Needs                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Competitive theorycrafter** | Exact copy counts, banlist validation, opening-hand probabilities, quick goldfishing, import/export with other simulators. |
| **Casual brewer**             | Browse and filter cards easily, build for fun, share a deck link.                                                          |
| **Newcomer**                  | Clear validation messages, understand why a deck is illegal.                                                               |

## Goals

- Best-in-class deck editor in the browser: fast, accessible, keyboard-friendly.
- Always up-to-date card pool, banlists and images via an automated pipeline.
- Solo and AI testing that grows from test hands to a rules-enforced simulator.
- Zero hosting cost; fully open source and a showcase of engineering practices.

## Non-goals

- Online PvP, matchmaking, chat or ranked play.
- Monetization of any kind.
- Card trading, collection tracking or price tracking.
- Replacing official digital games.

## Success metrics

- Search results in < 50 ms; initial JS ≤ 200 KB gzip; Lighthouse performance and accessibility ≥ 95.
- A deck round-trips with EDOPro through `.ydk` and `ydke://` without loss.
- Card pool updated within 24 h of upstream changes.
- Constitution gates enforced by CI on every PR.
