export const MAX_SANDBOX_IMPORT_BYTES = 512 * 1024;

export type SingleSlotZoneId = 'field';
export type IndexedZoneId = 'mmz' | 'stz' | 'emz';
export type PileZoneId = 'gy' | 'banished' | 'mainDeck' | 'extraDeck' | 'hand';

export type MmzIndex = 0 | 1 | 2 | 3 | 4;
export type StzIndex = 0 | 1 | 2 | 3 | 4;
export type EmzIndex = 0 | 1;

export type ZoneRef =
  | { zone: 'field' }
  | { zone: 'mmz'; index: MmzIndex }
  | { zone: 'stz'; index: StzIndex }
  | { zone: 'emz'; index: EmzIndex }
  | { zone: PileZoneId };

export type CardPosition = 'attack' | 'defense';
export type CardOrientation = 'face-up' | 'face-down';
export type DuelPhase = 'DP' | 'SP' | 'MP1' | 'BP' | 'MP2' | 'EP';

export interface TokenSpec {
  name: string;
  atk: number;
  def: number;
  level: number;
  attribute?: string;
  monsterType?: string;
}

export interface BoardCardInstance {
  instanceId: string;
  cardId: number;
  position: CardPosition;
  orientation: CardOrientation;
  counters: Record<string, number>;
  note: string;
  xyzMaterials: BoardCardInstance[];
  isToken: boolean;
  tokenSpec?: TokenSpec;
}

export interface DuelUtilities {
  lp: number;
  turn: number;
  phase: DuelPhase;
  lastCoin?: 'heads' | 'tails';
  lastDie?: 1 | 2 | 3 | 4 | 5 | 6;
}

export type FiveSlotTuple = [
  BoardCardInstance | null,
  BoardCardInstance | null,
  BoardCardInstance | null,
  BoardCardInstance | null,
  BoardCardInstance | null,
];

export type TwoSlotTuple = [BoardCardInstance | null, BoardCardInstance | null];

export interface SandboxState {
  deckId: string;
  seed: number;
  rngStep: number;
  tokenCounter: number;
  initialMainDeckIds: ReadonlyArray<number>;
  initialExtraDeckIds: ReadonlyArray<number>;
  mmz: FiveSlotTuple;
  stz: FiveSlotTuple;
  emz: TwoSlotTuple;
  field: BoardCardInstance | null;
  gy: BoardCardInstance[];
  banished: BoardCardInstance[];
  mainDeck: BoardCardInstance[];
  extraDeck: BoardCardInstance[];
  hand: BoardCardInstance[];
  utilities: DuelUtilities;
}

export type SandboxAction =
  | { type: 'shuffleMainDeck' }
  | { type: 'draw'; count: 1 | 5 | 6 }
  | { type: 'millTop' }
  | { type: 'moveCard'; instanceId: string; target: ZoneRef; position?: 'top' | 'bottom' }
  | { type: 'setPosition'; instanceId: string; position: CardPosition }
  | { type: 'toggleOrientation'; instanceId: string }
  | { type: 'adjustCounter'; instanceId: string; counterName: string; delta: number }
  | { type: 'setNote'; instanceId: string; note: string }
  | { type: 'attachXyzMaterial'; materialInstanceId: string; hostInstanceId: string }
  | {
      type: 'detachXyzMaterial';
      hostInstanceId: string;
      materialInstanceId: string;
      target: ZoneRef;
    }
  | { type: 'spawnToken'; target: ZoneRef; spec: TokenSpec }
  | { type: 'removeToken'; instanceId: string }
  | { type: 'adjustLp'; delta: number }
  | { type: 'setLp'; lp: number }
  | { type: 'halveLp' }
  | { type: 'flipCoin' }
  | { type: 'rollDie' }
  | { type: 'setPhase'; phase: DuelPhase }
  | { type: 'nextTurn' }
  | { type: 'reset'; seed?: number };

export interface SandboxSnapshot {
  id: string;
  deckId: string;
  kind: 'snapshot';
  name: string;
  state: SandboxState;
  createdAt: string;
  updatedAt: string;
}

export interface SandboxReplay {
  id: string;
  deckId: string;
  kind: 'replay';
  name: string;
  initialState: SandboxState;
  actions: SandboxAction[];
  createdAt: string;
  updatedAt: string;
}

export type SandboxRecord = SandboxSnapshot | SandboxReplay;

export type SandboxImportErrorCode = 'input-too-large' | 'invalid-syntax' | 'invalid-schema';

export interface SandboxImportError {
  code: SandboxImportErrorCode;
  message: string;
}
