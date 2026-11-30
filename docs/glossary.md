# Glossary

| Term | Definition |
|---|---|
| **Main Deck** | Core deck, 40–60 cards. |
| **Extra Deck** | Up to 15 Fusion, Synchro, Xyz and Link monsters. Pendulum monsters stay in the Main Deck unless they are also Fusion/Synchro/Xyz. |
| **Side Deck** | Up to 15 cards swapped in between games. |
| **Passcode** | The numeric ID printed on a card (8 digits, may have leading zeros). Primary identifier in `.ydk`/`ydke://`. |
| **Alias** | cdb field linking either an alternate artwork (same printed name) or an "always treated as" card (different printed name) to another passcode. In YGOForge, both the 3-copy limit and banlist status apply strictly by **printed card name** (so alternate artworks share limits via `alias`, while cards with different printed names do not). |
| **Setcode / archetype** | Bit-packed identifiers of archetypes a card belongs to (16 bits per archetype, up to four per card). |
| **Banlist (Forbidden List)** | Restricts copies per card: Forbidden = 0, Limited = 1, Semi-Limited = 2, otherwise 3. |
| **TCG / OCG** | Western (Trading Card Game) and Asian (Official Card Game) formats. Different card pools and banlists. |
| **YDK** | Plain-text deck format with `#main`, `#extra`, `!side` sections of passcodes. |
| **YDKE** | `ydke://` URL: base64 of little-endian uint32 passcode arrays for main, extra and side, separated by `!`. |
| **cdb** | SQLite card database used by ocgcore (tables `datas` and `texts`). |
| **BabelCDB** | Project Ignis repository of up-to-date cdb files. |
| **ocgcore** | The C++ rules engine shared by EDOPro and most simulators. |
| **CardScripts** | Lua scripts implementing each card's effects for ocgcore. |
| **LFList** | Project Ignis banlist file format. |
| **Goldfishing** | Playing a deck alone, without an opponent, to test it. |
| **Test hand** | A random opening hand (5 cards first, 6 going second) drawn from a deck. |
| **Hypergeometric distribution** | Probability model for drawing cards without replacement; used for opening-hand odds. |
| **Manifest** | `manifest.json` describing the current card-data version, hash and asset locations. |
| **ADR** | Architecture Decision Record. |
| **SDD** | Spec-Driven Development. |
