import { BinaryWriter } from '../protocol/binary.js';
import {
  BATTLE_RESPONSE,
  IDLE_RESPONSE,
  LOCATION,
  MSG,
  PHASE,
  POS,
} from '../protocol/constants.js';
import type { QueriedFieldCardStats } from '../protocol/query.js';
import type { SoloMode } from '../state/types.js';

export interface EngineCardMeta {
  id: number;
  alias?: number | null;
  setcodes?: ReadonlyArray<number>;
  name: string;
  frameType: string;
  typeFlags?: ReadonlyArray<string>;
  attribute?: string | null;
  race?: string | null;
  atk: number | null;
  def: number | null;
  level: number | null;
  rank?: number | null;
  linkRating?: number | null;
  linkMarkers?: ReadonlyArray<string>;
  pendulumScale?: number | null;
}

export interface DuelInitConfig {
  seed: number;
  mode: SoloMode;
  main: number[];
  extra: number[];
  cardCatalog: ReadonlyArray<EngineCardMeta>;
}

export interface FieldStatsUpdate {
  player: 0 | 1;
  location: number;
  cards: QueriedFieldCardStats[];
}

export interface DuelRuntime {
  init(config: DuelInitConfig): Uint8Array;
  respond(value: number | Uint8Array): Uint8Array;
  queryFieldStats?(): FieldStatsUpdate[];
  dispose(): void;
}

function frameMessage(msgId: number, writeBody: (w: BinaryWriter) => void): Uint8Array {
  const body = new BinaryWriter();
  body.writeUint8(msgId);
  writeBody(body);
  const bodyBytes = body.toUint8Array();

  const frame = new BinaryWriter(bodyBytes.byteLength + 4);
  frame.writeUint32(bodyBytes.byteLength);
  frame.writeBytes(bodyBytes);
  return frame.toUint8Array();
}

function concatUint8Arrays(chunks: ReadonlyArray<Uint8Array>): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

interface ZoneCard {
  code: number;
  atk: number;
  def: number;
  level: number;
  isMonster: boolean;
  isSpell: boolean;
  isTrap: boolean;
  canAttack: boolean;
}

/**
 * Deterministic binary-protocol rules runtime emitting real `ocgcore` `MSG_*` frames.
 * Used when `ocgcore.wasm` is not served (e.g., fixture E2E & unit tests) and shares
 * the exact same binary protocol, parser, encoder, and reducer as `OcgCoreWasmRuntime`.
 */
export class ScriptedRulesRuntime implements DuelRuntime {
  private catalog = new Map<number, EngineCardMeta>();
  private mode: SoloMode = 'goldfish';
  private turn = 1;
  private turnPlayer: 0 | 1 = 0;
  private phase: number = PHASE.MAIN1;
  private normalSummonUsed = false;
  private lp: [number, number] = [8000, 8000];
  private deck: [number[], number[]] = [[], []];
  private hand: [ZoneCard[], ZoneCard[]] = [[], []];
  private mmz: [(ZoneCard | null)[], (ZoneCard | null)[]] = [
    [null, null, null, null, null],
    [null, null, null, null, null],
  ];
  private stz: [(ZoneCard | null)[], (ZoneCard | null)[]] = [
    [null, null, null, null, null],
    [null, null, null, null, null],
  ];
  private pendingPrompt: 'idle' | 'battle' | 'chain' | 'select_tribute' | 'select_place' = 'idle';
  private pendingSummonHandIdx = -1;
  private pendingSpellHandIdx = -1;
  private pendingChainCard: ZoneCard | null = null;
  private pendingChainSeq = 0;
  private winner: number | null = null;

  private toZoneCard(code: number): ZoneCard {
    const meta = this.catalog.get(code);
    const frame = meta?.frameType ?? 'normal';
    const isSpell = frame === 'spell';
    const isTrap = frame === 'trap';
    const isMonster = !isSpell && !isTrap;
    return {
      code,
      atk: meta?.atk ?? 1500,
      def: meta?.def ?? 1200,
      level: meta?.level ?? 4,
      isMonster,
      isSpell,
      isTrap,
      canAttack: true,
    };
  }

  private firstFreeMzone(player: 0 | 1): number {
    return this.mmz[player].findIndex((s) => s === null);
  }

  private firstFreeSzone(player: 0 | 1): number {
    return this.stz[player].findIndex((s) => s === null);
  }

  private buildIdlePromptFrame(): Uint8Array {
    const handCards = this.hand[0];
    const hasFreeMzone = this.firstFreeMzone(0) !== -1;
    const hasFreeSzone = this.firstFreeSzone(0) !== -1;
    const monsterCountOnField = this.mmz[0].filter((c) => c !== null).length;

    const summonable: Array<{ code: number; seq: number }> = [];
    const monsterSettable: Array<{ code: number; seq: number }> = [];
    const spellSettable: Array<{ code: number; seq: number }> = [];
    const activatable: Array<{ code: number; loc: number; seq: number }> = [];

    if (!this.normalSummonUsed) {
      handCards.forEach((c, idx) => {
        if (!c.isMonster) return;
        const needsTributes = c.level >= 5 ? (c.level >= 7 ? 2 : 1) : 0;
        if (needsTributes === 0 && hasFreeMzone) {
          summonable.push({ code: c.code, seq: idx });
          monsterSettable.push({ code: c.code, seq: idx });
        } else if (needsTributes > 0 && monsterCountOnField >= needsTributes) {
          summonable.push({ code: c.code, seq: idx });
        }
      });
    }

    if (hasFreeSzone) {
      handCards.forEach((c, idx) => {
        if (c.isSpell) {
          activatable.push({ code: c.code, loc: LOCATION.HAND, seq: idx });
          spellSettable.push({ code: c.code, seq: idx });
        } else if (c.isTrap) {
          spellSettable.push({ code: c.code, seq: idx });
        }
      });
    }

    this.pendingPrompt = 'idle';
    return frameMessage(MSG.SELECT_IDLECMD, (w) => {
      w.writeUint8(0); // player 0
      w.writeUint32(summonable.length);
      for (const s of summonable) {
        w.writeUint32(s.code).writeUint8(0).writeUint8(LOCATION.HAND).writeUint32(s.seq);
      }
      w.writeUint32(0); // spsummonable
      w.writeUint32(0); // repositionable
      w.writeUint32(monsterSettable.length);
      for (const m of monsterSettable) {
        w.writeUint32(m.code).writeUint8(0).writeUint8(LOCATION.HAND).writeUint32(m.seq);
      }
      w.writeUint32(spellSettable.length);
      for (const s of spellSettable) {
        w.writeUint32(s.code).writeUint8(0).writeUint8(LOCATION.HAND).writeUint32(s.seq);
      }
      w.writeUint32(activatable.length);
      for (const a of activatable) {
        w.writeUint32(a.code)
          .writeUint8(0)
          .writeUint8(a.loc)
          .writeUint32(a.seq)
          .writeUint64(0)
          .writeUint8(0);
      }
      w.writeUint8(this.phase === PHASE.MAIN1 ? 1 : 0); // canBattlePhase
      w.writeUint8(1); // canEndPhase
      w.writeUint8(0); // canShuffleHand
    });
  }

  private buildBattlePromptFrame(): Uint8Array {
    const attackers: Array<{ code: number; seq: number }> = [];
    this.mmz[0].forEach((c, seq) => {
      if (c && c.canAttack) {
        attackers.push({ code: c.code, seq });
      }
    });

    this.pendingPrompt = 'battle';
    return frameMessage(MSG.SELECT_BATTLECMD, (w) => {
      w.writeUint8(0);
      w.writeUint32(0); // activatable
      w.writeUint32(attackers.length);
      for (const a of attackers) {
        w.writeUint32(a.code)
          .writeUint8(0)
          .writeUint8(LOCATION.MZONE)
          .writeUint8(a.seq)
          .writeUint8(1);
      }
      w.writeUint8(1); // canMainPhase2
      w.writeUint8(1); // canEndPhase
    });
  }

  init(config: DuelInitConfig): Uint8Array {
    this.catalog = new Map(config.cardCatalog.map((c) => [c.id, c]));
    this.mode = config.mode;
    this.turn = 1;
    this.turnPlayer = 0;
    this.phase = PHASE.MAIN1;
    this.normalSummonUsed = false;
    this.lp = [8000, 8000];
    this.mmz = [
      [null, null, null, null, null],
      [null, null, null, null, null],
    ];
    this.stz = [
      [null, null, null, null, null],
      [null, null, null, null, null],
    ];
    this.winner = null;

    const p0Deck = [...config.main];
    const p0HandCodes = p0Deck.splice(0, Math.min(5, p0Deck.length));
    this.deck[0] = p0Deck;
    this.hand[0] = p0HandCodes.map((c) => this.toZoneCard(c));

    // Dummy opponent holds a basic targetable monster on MMZ 2 and 35 cards in deck
    const dummyMonsterCode = config.main[0] ?? 89631139;
    this.deck[1] =
      config.mode === 'dummy' ? Array.from({ length: 35 }, () => dummyMonsterCode) : [];
    this.hand[1] = [];

    const frames: Uint8Array[] = [
      frameMessage(MSG.START, (w) => {
        w.writeUint8(0)
          .writeInt32(8000)
          .writeInt32(8000)
          .writeUint16(config.main.length)
          .writeUint16(config.extra.length)
          .writeUint16(this.deck[1].length)
          .writeUint16(0);
      }),
      frameMessage(MSG.NEW_TURN, (w) => w.writeUint8(0)),
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.DRAW)),
      frameMessage(MSG.DRAW, (w) => {
        w.writeUint8(0).writeUint32(p0HandCodes.length);
        for (const c of p0HandCodes) {
          w.writeUint32(c).writeUint32(POS.FACEUP_ATTACK);
        }
      }),
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.STANDBY)),
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.MAIN1)),
    ];

    if (config.mode === 'dummy') {
      const dummyCard: ZoneCard = {
        code: dummyMonsterCode,
        atk: 1000,
        def: 1000,
        level: 4,
        isMonster: true,
        isSpell: false,
        isTrap: false,
        canAttack: false,
      };
      this.mmz[1][2] = dummyCard;
      frames.push(
        frameMessage(MSG.MOVE, (w) => {
          w.writeUint32(dummyCard.code)
            .writeUint8(1)
            .writeUint8(LOCATION.DECK)
            .writeUint32(0)
            .writeUint32(POS.FACEDOWN_DEFENSE)
            .writeUint8(1)
            .writeUint8(LOCATION.MZONE)
            .writeUint32(2)
            .writeUint32(POS.FACEUP_ATTACK)
            .writeUint32(0);
        }),
      );
    }

    frames.push(this.buildIdlePromptFrame());
    return concatUint8Arrays(frames);
  }

  respond(value: number | Uint8Array): Uint8Array {
    if (this.winner !== null) {
      return new Uint8Array(0);
    }

    if (this.pendingPrompt === 'idle' && typeof value === 'number') {
      const action = value & 0xffff;
      const idx = (value >>> 16) & 0xffff;

      if (action === IDLE_RESPONSE.SUMMON) {
        const summonable = this.hand[0].filter((c) => c.isMonster);
        const target = summonable[idx];
        const handIdx = target ? this.hand[0].indexOf(target) : -1;
        if (target && handIdx !== -1) {
          this.pendingSummonHandIdx = handIdx;
          const seq = this.firstFreeMzone(0);
          if (seq !== -1) {
            this.hand[0].splice(handIdx, 1);
            this.mmz[0][seq] = target;
            this.normalSummonUsed = true;
            return concatUint8Arrays([
              frameMessage(MSG.MOVE, (w) => {
                w.writeUint32(target.code)
                  .writeUint8(0)
                  .writeUint8(LOCATION.HAND)
                  .writeUint32(handIdx)
                  .writeUint32(POS.FACEUP_ATTACK)
                  .writeUint8(0)
                  .writeUint8(LOCATION.MZONE)
                  .writeUint32(seq)
                  .writeUint32(POS.FACEUP_ATTACK)
                  .writeUint32(0);
              }),
              frameMessage(MSG.SUMMONING, (w) => {
                w.writeUint32(target.code)
                  .writeUint8(0)
                  .writeUint8(LOCATION.MZONE)
                  .writeUint32(seq)
                  .writeUint32(POS.FACEUP_ATTACK);
              }),
              this.buildIdlePromptFrame(),
            ]);
          }
        }
      }

      if (action === IDLE_RESPONSE.ACTIVATE) {
        const spells = this.hand[0].filter((c) => c.isSpell);
        const target = spells[idx];
        const handIdx = target ? this.hand[0].indexOf(target) : -1;
        const szSeq = this.firstFreeSzone(0);
        if (target && handIdx !== -1 && szSeq !== -1) {
          this.hand[0].splice(handIdx, 1);
          this.stz[0][szSeq] = target;
          this.pendingChainCard = target;
          this.pendingChainSeq = szSeq;
          this.pendingPrompt = 'chain';
          return concatUint8Arrays([
            frameMessage(MSG.MOVE, (w) => {
              w.writeUint32(target.code)
                .writeUint8(0)
                .writeUint8(LOCATION.HAND)
                .writeUint32(handIdx)
                .writeUint32(POS.FACEUP_ATTACK)
                .writeUint8(0)
                .writeUint8(LOCATION.SZONE)
                .writeUint32(szSeq)
                .writeUint32(POS.FACEUP_ATTACK)
                .writeUint32(0);
            }),
            frameMessage(MSG.CHAINING, (w) => {
              w.writeUint32(target.code)
                .writeUint8(0)
                .writeUint8(LOCATION.SZONE)
                .writeUint32(szSeq)
                .writeUint32(POS.FACEUP_ATTACK)
                .writeUint8(0)
                .writeUint8(LOCATION.SZONE)
                .writeUint32(szSeq)
                .writeUint64(0)
                .writeUint32(1);
            }),
            frameMessage(MSG.SELECT_CHAIN, (w) => {
              w.writeUint8(0)
                .writeUint8(0)
                .writeUint8(0)
                .writeUint32(0)
                .writeUint32(0)
                .writeUint32(0);
            }),
          ]);
        }
      }

      if (action === IDLE_RESPONSE.TO_BP) {
        this.phase = PHASE.BATTLE_START;
        return concatUint8Arrays([
          frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.BATTLE_START)),
          this.buildBattlePromptFrame(),
        ]);
      }

      if (action === IDLE_RESPONSE.TO_EP) {
        return this.advanceEndPhaseToNextTurn();
      }
    }

    if (this.pendingPrompt === 'chain') {
      const card = this.pendingChainCard;
      const seq = this.pendingChainSeq;
      this.pendingChainCard = null;
      const frames: Uint8Array[] = [
        frameMessage(MSG.CHAIN_SOLVING, (w) => w.writeUint8(1)),
        frameMessage(MSG.CHAIN_SOLVED, (w) => w.writeUint8(1)),
        frameMessage(MSG.CHAIN_END, () => undefined),
      ];
      if (card) {
        this.stz[0][seq] = null;
        frames.push(
          frameMessage(MSG.MOVE, (w) => {
            w.writeUint32(card.code)
              .writeUint8(0)
              .writeUint8(LOCATION.SZONE)
              .writeUint32(seq)
              .writeUint32(POS.FACEUP_ATTACK)
              .writeUint8(0)
              .writeUint8(LOCATION.GRAVE)
              .writeUint32(0)
              .writeUint32(POS.FACEUP_ATTACK)
              .writeUint32(0);
          }),
        );
        // Simple Spell effect: draw 1 if deck has cards
        const drawn = this.deck[0].shift();
        if (drawn !== undefined) {
          this.hand[0].push(this.toZoneCard(drawn));
          frames.push(
            frameMessage(MSG.DRAW, (w) =>
              w.writeUint8(0).writeUint32(1).writeUint32(drawn).writeUint32(POS.FACEUP_ATTACK),
            ),
          );
        }
      }
      frames.push(this.buildIdlePromptFrame());
      return concatUint8Arrays(frames);
    }

    if (this.pendingPrompt === 'battle' && typeof value === 'number') {
      const action = value & 0xffff;
      const idx = (value >>> 16) & 0xffff;

      if (action === BATTLE_RESPONSE.ATTACK) {
        const attackers = this.mmz[0]
          .map((c, seq) => ({ c, seq }))
          .filter(
            (item): item is { c: ZoneCard; seq: number } => item.c !== null && item.c.canAttack,
          );
        const chosen = attackers[idx];
        if (chosen) {
          chosen.c.canAttack = false;
          const oppMonsterSeq = this.mmz[1].findIndex((m) => m !== null);
          const frames: Uint8Array[] = [];
          let damage = chosen.c.atk;

          const oppMonster = oppMonsterSeq !== -1 ? this.mmz[1][oppMonsterSeq] : undefined;
          if (oppMonster) {
            damage = Math.max(0, chosen.c.atk - oppMonster.atk);
            if (chosen.c.atk >= oppMonster.atk) {
              this.mmz[1][oppMonsterSeq] = null;
              frames.push(
                frameMessage(MSG.MOVE, (w) => {
                  w.writeUint32(oppMonster.code)
                    .writeUint8(1)
                    .writeUint8(LOCATION.MZONE)
                    .writeUint32(oppMonsterSeq)
                    .writeUint32(POS.FACEUP_ATTACK)
                    .writeUint8(1)
                    .writeUint8(LOCATION.GRAVE)
                    .writeUint32(0)
                    .writeUint32(POS.FACEUP_ATTACK)
                    .writeUint32(0);
                }),
              );
            }
          }

          this.lp[1] = Math.max(0, this.lp[1] - damage);
          frames.push(frameMessage(MSG.DAMAGE, (w) => w.writeUint8(1).writeInt32(damage)));

          if (this.lp[1] <= 0) {
            this.winner = 0;
            frames.push(frameMessage(MSG.WIN, (w) => w.writeUint8(0).writeUint8(1)));
            return concatUint8Arrays(frames);
          }

          frames.push(this.buildBattlePromptFrame());
          return concatUint8Arrays(frames);
        }
      }

      if (action === BATTLE_RESPONSE.TO_MP2) {
        this.phase = PHASE.MAIN2;
        return concatUint8Arrays([
          frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.MAIN2)),
          this.buildIdlePromptFrame(),
        ]);
      }

      if (action === BATTLE_RESPONSE.TO_EP) {
        return this.advanceEndPhaseToNextTurn();
      }
    }

    return this.buildIdlePromptFrame();
  }

  private advanceEndPhaseToNextTurn(): Uint8Array {
    this.turn += 1;
    this.turnPlayer = 0;
    this.phase = PHASE.MAIN1;
    this.normalSummonUsed = false;
    for (const m of this.mmz[0]) {
      if (m) m.canAttack = true;
    }

    const frames: Uint8Array[] = [
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.END)),
      // Opponent turn passes immediately in solo mode
      frameMessage(MSG.NEW_TURN, (w) => w.writeUint8(1)),
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.END)),
      // Next player turn
      frameMessage(MSG.NEW_TURN, (w) => w.writeUint8(0)),
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.DRAW)),
    ];

    const drawn = this.deck[0].shift();
    if (drawn !== undefined) {
      this.hand[0].push(this.toZoneCard(drawn));
      frames.push(
        frameMessage(MSG.DRAW, (w) =>
          w.writeUint8(0).writeUint32(1).writeUint32(drawn).writeUint32(POS.FACEUP_ATTACK),
        ),
      );
    }

    frames.push(
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.STANDBY)),
      frameMessage(MSG.NEW_PHASE, (w) => w.writeUint16(PHASE.MAIN1)),
      this.buildIdlePromptFrame(),
    );

    return concatUint8Arrays(frames);
  }

  dispose(): void {
    this.catalog.clear();
  }
}
