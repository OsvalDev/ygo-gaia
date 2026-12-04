import { LOCATION, PHASE, POS } from '../protocol/constants.js';
import type { CardLocationRef, EngineMessage } from '../protocol/types.js';

import type {
  CardNameLookup,
  DuelBoardState,
  DuelCardSlot,
  DuelLogEntry,
  DuelPhaseCode,
  PlayerBoardZones,
} from './types.js';

function createEmptyPlayerZones(): PlayerBoardZones {
  return {
    mmz: [null, null, null, null, null],
    stz: [null, null, null, null, null],
    emz: [null, null],
    field: null,
    hand: [],
    gy: [],
    banished: [],
    mainDeckCount: 0,
    extraDeckCount: 0,
  };
}

export function createInitialDuelState(): DuelBoardState {
  return {
    started: false,
    turn: 1,
    turnPlayer: 0,
    phase: 'DP',
    lp: [8000, 8000],
    players: [createEmptyPlayerZones(), createEmptyPlayerZones()],
    chain: [],
    activePrompt: null,
    log: [],
    nextInstanceSeq: 1,
  };
}

export function mapEnginePhase(phaseValue: number): DuelPhaseCode {
  switch (phaseValue) {
    case PHASE.DRAW:
      return 'DP';
    case PHASE.STANDBY:
      return 'SP';
    case PHASE.MAIN1:
      return 'MP1';
    case PHASE.BATTLE_START:
    case PHASE.BATTLE_STEP:
    case PHASE.DAMAGE:
    case PHASE.DAMAGE_CAL:
    case PHASE.BATTLE:
      return 'BP';
    case PHASE.MAIN2:
      return 'MP2';
    case PHASE.END:
      return 'EP';
    default:
      return 'MP1';
  }
}

function posToState(pos: number): {
  position: 'attack' | 'defense';
  orientation: 'face-up' | 'face-down';
} {
  const isDefense = (pos & POS.DEFENSE) !== 0;
  const isFaceDown = (pos & POS.FACEDOWN) !== 0;
  return {
    position: isDefense ? 'defense' : 'attack',
    orientation: isFaceDown ? 'face-down' : 'face-up',
  };
}

function clonePlayerZones(z: PlayerBoardZones): PlayerBoardZones {
  return {
    mmz: [...z.mmz] as PlayerBoardZones['mmz'],
    stz: [...z.stz] as PlayerBoardZones['stz'],
    emz: [...z.emz] as PlayerBoardZones['emz'],
    field: z.field,
    hand: [...z.hand],
    gy: [...z.gy],
    banished: [...z.banished],
    mainDeckCount: z.mainDeckCount,
    extraDeckCount: z.extraDeckCount,
  };
}

function removeFromLocation(zones: PlayerBoardZones, ref: CardLocationRef): DuelCardSlot | null {
  if (ref.location === LOCATION.DECK) {
    zones.mainDeckCount = Math.max(0, zones.mainDeckCount - 1);
    return null;
  }
  if (ref.location === LOCATION.EXTRA) {
    zones.extraDeckCount = Math.max(0, zones.extraDeckCount - 1);
    return null;
  }
  if (ref.location === LOCATION.HAND) {
    const [removed] = zones.hand.splice(ref.sequence, 1);
    return removed ?? null;
  }
  if (ref.location === LOCATION.GRAVE) {
    const [removed] = zones.gy.splice(ref.sequence, 1);
    return removed ?? null;
  }
  if (ref.location === LOCATION.REMOVED) {
    const [removed] = zones.banished.splice(ref.sequence, 1);
    return removed ?? null;
  }
  if (ref.location === LOCATION.MZONE) {
    if (ref.sequence >= 0 && ref.sequence < 5) {
      const removed = zones.mmz[ref.sequence] ?? null;
      zones.mmz[ref.sequence] = null;
      return removed;
    }
    if (ref.sequence === 5 || ref.sequence === 6) {
      const emzIdx = ref.sequence - 5;
      const removed = zones.emz[emzIdx] ?? null;
      zones.emz[emzIdx] = null;
      return removed;
    }
  }
  if (ref.location === LOCATION.SZONE) {
    if (ref.sequence >= 0 && ref.sequence < 5) {
      const removed = zones.stz[ref.sequence] ?? null;
      zones.stz[ref.sequence] = null;
      return removed;
    }
    if (ref.sequence === 5) {
      const removed = zones.field;
      zones.field = null;
      return removed;
    }
  }
  return null;
}

function insertIntoLocation(
  zones: PlayerBoardZones,
  ref: CardLocationRef,
  slot: DuelCardSlot,
): void {
  if (ref.location === LOCATION.DECK) {
    zones.mainDeckCount += 1;
    return;
  }
  if (ref.location === LOCATION.EXTRA) {
    zones.extraDeckCount += 1;
    return;
  }
  if (ref.location === LOCATION.HAND) {
    zones.hand.push(slot);
    return;
  }
  if (ref.location === LOCATION.GRAVE) {
    zones.gy.push(slot);
    return;
  }
  if (ref.location === LOCATION.REMOVED) {
    zones.banished.push(slot);
    return;
  }
  if (ref.location === LOCATION.MZONE) {
    if (ref.sequence >= 0 && ref.sequence < 5) {
      zones.mmz[ref.sequence] = slot;
      return;
    }
    if (ref.sequence === 5 || ref.sequence === 6) {
      zones.emz[ref.sequence - 5] = slot;
      return;
    }
  }
  if (ref.location === LOCATION.SZONE) {
    if (ref.sequence >= 0 && ref.sequence < 5) {
      zones.stz[ref.sequence] = slot;
      return;
    }
    if (ref.sequence === 5) {
      zones.field = slot;
    }
  }
}

function appendLog(state: DuelBoardState, text: string): DuelLogEntry[] {
  const entry: DuelLogEntry = {
    id: state.log.length + 1,
    turn: state.turn,
    phase: state.phase,
    text,
  };
  return [...state.log, entry];
}

function defaultCardName(code: number): string {
  return code === 0 ? 'Unknown card' : `Card #${String(code)}`;
}

function playerLabel(player: number): string {
  return player === 0 ? 'Player' : 'Opponent';
}

export function formatDuelAnnouncement(
  message: EngineMessage,
  lookupName: CardNameLookup = defaultCardName,
): string | null {
  switch (message.type) {
    case 'start':
      return 'Duel started.';
    case 'new_turn':
      return `${playerLabel(message.player)} turn started.`;
    case 'new_phase':
      return `Entered ${mapEnginePhase(message.phase)} phase.`;
    case 'draw':
      return `${playerLabel(message.player)} drew ${String(message.cards.length)} card${message.cards.length === 1 ? '' : 's'}.`;
    case 'summoning':
      return `${playerLabel(message.location.controller)} Normal Summoned ${lookupName(message.code)}.`;
    case 'spsummoning':
      return `${playerLabel(message.location.controller)} Special Summoned ${lookupName(message.code)}.`;
    case 'set':
      return `${playerLabel(message.location.controller)} set a card.`;
    case 'chaining':
      return `Chain Link ${String(message.chainCount)}: ${lookupName(message.code)} activated.`;
    case 'chain_solving':
      return `Resolving Chain Link ${String(message.chainCount)}.`;
    case 'damage':
      return `${playerLabel(message.player)} took ${String(message.amount)} damage.`;
    case 'recover':
      return `${playerLabel(message.player)} gained ${String(message.amount)} LP.`;
    case 'pay_lpcost':
      return `${playerLabel(message.player)} paid ${String(message.amount)} LP.`;
    case 'win':
      return `${playerLabel(message.player)} won the duel.`;
    default:
      return null;
  }
}

function withAnnouncement(
  state: DuelBoardState,
  announcement: string | null,
): { state: DuelBoardState; announcement: string | null } {
  if (announcement === null) {
    return { state, announcement: null };
  }
  return {
    state: { ...state, log: appendLog(state, announcement) },
    announcement,
  };
}

export function applyEngineMessage(
  state: DuelBoardState,
  message: EngineMessage,
  lookupName: CardNameLookup = defaultCardName,
): { state: DuelBoardState; announcement: string | null } {
  const announcement = formatDuelAnnouncement(message, lookupName);

  switch (message.type) {
    case 'start': {
      const p0 = clonePlayerZones(state.players[0]);
      const p1 = clonePlayerZones(state.players[1]);
      p0.mainDeckCount = message.deckCount[0];
      p0.extraDeckCount = message.extraCount[0];
      p1.mainDeckCount = message.deckCount[1];
      p1.extraDeckCount = message.extraCount[1];
      const next: DuelBoardState = {
        ...state,
        started: true,
        lp: [message.lp[0], message.lp[1]],
        players: [p0, p1],
      };
      return withAnnouncement(next, announcement);
    }
    case 'new_turn': {
      const next: DuelBoardState = {
        ...state,
        started: true,
        turn:
          state.started && state.log.some((l) => l.text.includes('turn started'))
            ? state.turn + 1
            : 1,
        turnPlayer: message.player === 1 ? 1 : 0,
      };
      return withAnnouncement(next, announcement);
    }
    case 'new_phase': {
      const next: DuelBoardState = {
        ...state,
        phase: mapEnginePhase(message.phase),
      };
      return withAnnouncement(next, announcement);
    }
    case 'draw': {
      const pIdx = message.player === 1 ? 1 : 0;
      const players: [PlayerBoardZones, PlayerBoardZones] = [
        clonePlayerZones(state.players[0]),
        clonePlayerZones(state.players[1]),
      ];
      const target = players[pIdx];
      let seq = state.nextInstanceSeq;
      for (const code of message.cards) {
        target.mainDeckCount = Math.max(0, target.mainDeckCount - 1);
        target.hand.push({
          instanceId: `duel-card-${String(seq)}`,
          code,
          position: 'attack',
          orientation: pIdx === 0 ? 'face-up' : 'face-down',
          overlayCodes: [],
        });
        seq += 1;
      }
      const next: DuelBoardState = {
        ...state,
        players,
        nextInstanceSeq: seq,
      };
      return {
        state: announcement ? { ...next, log: appendLog(next, announcement) } : next,
        announcement,
      };
    }
    case 'shuffle_hand': {
      const pIdx = message.player === 1 ? 1 : 0;
      const players: [PlayerBoardZones, PlayerBoardZones] = [
        clonePlayerZones(state.players[0]),
        clonePlayerZones(state.players[1]),
      ];
      const target = players[pIdx];
      const pool = [...target.hand];
      let seq = state.nextInstanceSeq;
      target.hand = message.cards.map((code) => {
        const matchIdx = pool.findIndex((c) => c.code === code);
        if (matchIdx >= 0) {
          const [matched] = pool.splice(matchIdx, 1);
          if (matched !== undefined) {
            return matched;
          }
        }
        const created: DuelCardSlot = {
          instanceId: `duel-card-${String(seq)}`,
          code,
          position: 'attack',
          orientation: pIdx === 0 ? 'face-up' : 'face-down',
          overlayCodes: [],
        };
        seq += 1;
        return created;
      });
      return {
        state: {
          ...state,
          players,
          nextInstanceSeq: seq,
        },
        announcement: null,
      };
    }
    case 'move': {
      const players: [PlayerBoardZones, PlayerBoardZones] = [
        clonePlayerZones(state.players[0]),
        clonePlayerZones(state.players[1]),
      ];
      const fromPlayer = message.from.controller === 1 ? 1 : 0;
      const toPlayer = message.to.controller === 1 ? 1 : 0;
      const removed =
        message.from.location !== 0 ? removeFromLocation(players[fromPlayer], message.from) : null;
      let seq = state.nextInstanceSeq;
      const posState = posToState(message.to.position);
      const slot: DuelCardSlot = removed
        ? {
            instanceId: removed.instanceId,
            code: message.code !== 0 ? message.code : removed.code,
            position: posState.position,
            orientation: posState.orientation,
            overlayCodes: removed.overlayCodes,
          }
        : {
            instanceId: `duel-card-${String(seq)}`,
            code: message.code,
            position: posState.position,
            orientation: posState.orientation,
            overlayCodes: [],
          };
      if (!removed) {
        seq += 1;
      }
      if (message.to.location !== 0) {
        insertIntoLocation(players[toPlayer], message.to, slot);
      }
      return {
        state: {
          ...state,
          players,
          nextInstanceSeq: seq,
        },
        announcement: null,
      };
    }
    case 'pos_change': {
      const pIdx = message.controller === 1 ? 1 : 0;
      const players: [PlayerBoardZones, PlayerBoardZones] = [
        clonePlayerZones(state.players[0]),
        clonePlayerZones(state.players[1]),
      ];
      const target = players[pIdx];
      const posState = posToState(message.newPosition);
      if (message.location === LOCATION.MZONE && message.sequence < 5) {
        const existing = target.mmz[message.sequence];
        if (existing) {
          target.mmz[message.sequence] = { ...existing, ...posState };
        }
      } else if (message.location === LOCATION.SZONE && message.sequence < 5) {
        const existing = target.stz[message.sequence];
        if (existing) {
          target.stz[message.sequence] = { ...existing, ...posState };
        }
      }
      return { state: { ...state, players }, announcement: null };
    }
    case 'set':
    case 'summoning':
    case 'spsummoning':
      return {
        state: announcement ? { ...state, log: appendLog(state, announcement) } : state,
        announcement,
      };
    case 'chaining': {
      const next: DuelBoardState = {
        ...state,
        chain: [
          ...state.chain,
          {
            chainCount: message.chainCount,
            code: message.code,
            controller: message.location.controller,
            descriptionId: message.descriptionId,
            resolving: false,
            solved: false,
          },
        ],
      };
      return withAnnouncement(next, announcement);
    }
    case 'chain_solving':
      return withAnnouncement(
        {
          ...state,
          chain: state.chain.map((c) =>
            c.chainCount === message.chainCount ? { ...c, resolving: true } : c,
          ),
        },
        announcement,
      );
    case 'chain_solved':
      return {
        state: {
          ...state,
          chain: state.chain.map((c) =>
            c.chainCount === message.chainCount ? { ...c, resolving: false, solved: true } : c,
          ),
        },
        announcement: null,
      };
    case 'chain_end':
      return {
        state: { ...state, chain: [] },
        announcement: null,
      };
    case 'damage': {
      const lp: [number, number] = [...state.lp] as [number, number];
      const pIdx = message.player === 1 ? 1 : 0;
      lp[pIdx] = Math.max(0, lp[pIdx] - message.amount);
      return withAnnouncement({ ...state, lp }, announcement);
    }
    case 'recover': {
      const lp: [number, number] = [...state.lp] as [number, number];
      const pIdx = message.player === 1 ? 1 : 0;
      lp[pIdx] = lp[pIdx] + message.amount;
      return withAnnouncement({ ...state, lp }, announcement);
    }
    case 'pay_lpcost': {
      const lp: [number, number] = [...state.lp] as [number, number];
      const pIdx = message.player === 1 ? 1 : 0;
      lp[pIdx] = Math.max(0, lp[pIdx] - message.amount);
      return withAnnouncement({ ...state, lp }, announcement);
    }
    case 'lp_update': {
      const lp: [number, number] = [...state.lp] as [number, number];
      const pIdx = message.player === 1 ? 1 : 0;
      lp[pIdx] = message.lp;
      return { state: { ...state, lp }, announcement: null };
    }
    case 'field_stats': {
      if (message.location !== LOCATION.MZONE) {
        return { state, announcement: null };
      }
      const players: [PlayerBoardZones, PlayerBoardZones] = [
        clonePlayerZones(state.players[0]),
        clonePlayerZones(state.players[1]),
      ];
      const target = players[message.player];
      for (const entry of message.cards) {
        if (entry.sequence < 0 || entry.sequence > 6) {
          continue;
        }
        const existing =
          entry.sequence < 5 ? target.mmz[entry.sequence] : target.emz[entry.sequence - 5];
        if (!existing) {
          continue;
        }
        const updated: DuelCardSlot = {
          ...existing,
          ...(entry.level !== undefined ? { currentLevel: entry.level } : {}),
          ...(entry.rank !== undefined ? { currentRank: entry.rank } : {}),
          ...(entry.atk !== undefined ? { currentAtk: entry.atk } : {}),
          ...(entry.def !== undefined ? { currentDef: entry.def } : {}),
        };
        if (entry.sequence < 5) {
          target.mmz[entry.sequence] = updated;
        } else {
          target.emz[entry.sequence - 5] = updated;
        }
      }
      return { state: { ...state, players }, announcement: null };
    }
    case 'win':
      return withAnnouncement(
        {
          ...state,
          activePrompt: null,
          winner: { player: message.player, reason: message.reason },
        },
        announcement,
      );
    case 'prompt':
      return {
        state: { ...state, activePrompt: message.prompt },
        announcement: null,
      };
    case 'unknown':
      return { state, announcement: null };
  }
}
