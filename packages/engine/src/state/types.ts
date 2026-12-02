import type { EnginePrompt } from '../protocol/types.js';

export type DuelPhaseCode = 'DP' | 'SP' | 'MP1' | 'BP' | 'MP2' | 'EP';

export type SoloMode = 'goldfish' | 'dummy';

export interface DuelCardSlot {
  instanceId: string;
  code: number;
  position: 'attack' | 'defense';
  orientation: 'face-up' | 'face-down';
  overlayCodes: number[];
  currentLevel?: number;
  currentRank?: number;
  currentAtk?: number;
  currentDef?: number;
}

export interface PlayerBoardZones {
  mmz: [
    DuelCardSlot | null,
    DuelCardSlot | null,
    DuelCardSlot | null,
    DuelCardSlot | null,
    DuelCardSlot | null,
  ];
  stz: [
    DuelCardSlot | null,
    DuelCardSlot | null,
    DuelCardSlot | null,
    DuelCardSlot | null,
    DuelCardSlot | null,
  ];
  emz: [DuelCardSlot | null, DuelCardSlot | null];
  field: DuelCardSlot | null;
  hand: DuelCardSlot[];
  gy: DuelCardSlot[];
  banished: DuelCardSlot[];
  mainDeckCount: number;
  extraDeckCount: number;
}

export interface ChainLinkState {
  chainCount: number;
  code: number;
  controller: number;
  descriptionId: number;
  resolving: boolean;
  solved: boolean;
}

export interface DuelLogEntry {
  id: number;
  turn: number;
  phase: DuelPhaseCode;
  text: string;
}

export interface DuelBoardState {
  started: boolean;
  turn: number;
  turnPlayer: 0 | 1;
  phase: DuelPhaseCode;
  lp: [number, number];
  players: [PlayerBoardZones, PlayerBoardZones];
  chain: ChainLinkState[];
  activePrompt: EnginePrompt | null;
  log: DuelLogEntry[];
  winner?: { player: number; reason: number };
  nextInstanceSeq: number;
}

export type CardNameLookup = (code: number) => string;
