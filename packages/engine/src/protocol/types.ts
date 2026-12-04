/** Strongly typed ocgcore messages and player response choices (zero any). */

import type { QueriedFieldCardStats } from './query.js';

export interface CardLocationRef {
  controller: number;
  location: number;
  sequence: number;
  position: number;
}

export interface IdleCardCandidate {
  code: number;
  controller: number;
  location: number;
  sequence: number;
}

export interface IdleActivateCandidate extends IdleCardCandidate {
  descriptionId: number;
}

export interface IdleActionChoices {
  summonable: IdleCardCandidate[];
  specialSummonable: IdleCardCandidate[];
  repositionable: IdleCardCandidate[];
  monsterSettable: IdleCardCandidate[];
  spellSettable: IdleCardCandidate[];
  activatable: IdleActivateCandidate[];
  canBattlePhase: boolean;
  canEndPhase: boolean;
  canShuffleHand: boolean;
}

export interface BattleAttackCandidate extends IdleCardCandidate {
  directAttack: boolean;
}

export interface BattleActionChoices {
  activatable: IdleActivateCandidate[];
  attackable: BattleAttackCandidate[];
  canMainPhase2: boolean;
  canEndPhase: boolean;
}

export interface ChainCandidate {
  effectType: number;
  code: number;
  controller: number;
  location: number;
  sequence: number;
  subSequence: number;
  descriptionId: number;
}

export interface CardCandidate {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  subSequence: number;
}

export interface TributeCandidate {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  releaseParam: number;
}

export interface SumCandidate extends CardCandidate {
  value: number;
}

export interface SortCardCandidate {
  code: number;
  controller: number;
  location: number;
  sequence: number;
}

export interface CounterCardCandidate {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  available: number;
}

export type EnginePrompt =
  | { kind: 'idle'; player: number; actions: IdleActionChoices }
  | { kind: 'battle'; player: number; actions: BattleActionChoices }
  | {
      kind: 'chain';
      player: number;
      specCount: number;
      forced: boolean;
      chains: ChainCandidate[];
    }
  | {
      kind: 'select_card';
      player: number;
      cancelable: boolean;
      min: number;
      max: number;
      candidates: CardCandidate[];
    }
  | {
      kind: 'select_tribute';
      player: number;
      cancelable: boolean;
      min: number;
      max: number;
      candidates: TributeCandidate[];
    }
  | {
      kind: 'select_place';
      player: number;
      count: number;
      fieldMask: number;
      isDisfield: boolean;
    }
  | {
      kind: 'select_position';
      player: number;
      code: number;
      positionsMask: number;
    }
  | { kind: 'select_option'; player: number; options: number[] }
  | { kind: 'select_yesno'; player: number; descriptionId: number }
  | {
      kind: 'select_effectyn';
      player: number;
      code: number;
      location: CardLocationRef;
      descriptionId: number;
    }
  | {
      kind: 'select_sum';
      player: number;
      selectMax: boolean;
      targetSum: number;
      min: number;
      max: number;
      mustSelect: SumCandidate[];
      candidates: SumCandidate[];
    }
  | {
      kind: 'select_unselect_card';
      player: number;
      finishable: boolean;
      cancelable: boolean;
      min: number;
      max: number;
      selectable: CardCandidate[];
      unselectable: CardCandidate[];
    }
  | {
      kind: 'sort_card';
      player: number;
      isChain: boolean;
      cards: SortCardCandidate[];
    }
  | {
      kind: 'select_counter';
      player: number;
      counterType: number;
      count: number;
      cards: CounterCardCandidate[];
    }
  | { kind: 'announce_race'; player: number; count: number; availableMask: number }
  | { kind: 'announce_attrib'; player: number; count: number; availableMask: number }
  | { kind: 'announce_number'; player: number; options: number[] }
  | { kind: 'announce_card'; player: number; opcodes: number[] };

export type EngineMessage =
  | {
      type: 'start';
      playerType: number;
      lp: [number, number];
      deckCount: [number, number];
      extraCount: [number, number];
    }
  | { type: 'win'; player: number; reason: number }
  | { type: 'new_turn'; player: number }
  | { type: 'new_phase'; phase: number }
  | { type: 'draw'; player: number; cards: number[] }
  | { type: 'shuffle_hand'; player: number; cards: number[] }
  | { type: 'move'; code: number; from: CardLocationRef; to: CardLocationRef; reason: number }
  | {
      type: 'pos_change';
      code: number;
      controller: number;
      location: number;
      sequence: number;
      prevPosition: number;
      newPosition: number;
    }
  | { type: 'set'; code: number; location: CardLocationRef }
  | { type: 'summoning'; code: number; location: CardLocationRef }
  | { type: 'spsummoning'; code: number; location: CardLocationRef }
  | {
      type: 'chaining';
      code: number;
      location: CardLocationRef;
      triggeringController: number;
      triggeringLocation: number;
      triggeringSequence: number;
      descriptionId: number;
      chainCount: number;
    }
  | { type: 'chain_solving'; chainCount: number }
  | { type: 'chain_solved'; chainCount: number }
  | { type: 'chain_end' }
  | { type: 'damage'; player: number; amount: number }
  | { type: 'recover'; player: number; amount: number }
  | { type: 'pay_lpcost'; player: number; amount: number }
  | { type: 'lp_update'; player: number; lp: number }
  | {
      type: 'field_stats';
      player: 0 | 1;
      location: number;
      cards: ReadonlyArray<QueriedFieldCardStats>;
    }
  | { type: 'prompt'; prompt: EnginePrompt }
  | { type: 'unknown'; msgId: number; rawLength: number };

export type PlayerResponseChoice =
  | {
      kind: 'idle';
      action: 'summon' | 'spsummon' | 'reposition' | 'mset' | 'sset' | 'activate';
      index: number;
    }
  | { kind: 'idle'; action: 'to_bp' | 'to_ep' | 'shuffle_hand' }
  | { kind: 'battle'; action: 'activate' | 'attack'; index: number }
  | { kind: 'battle'; action: 'to_mp2' | 'to_ep' }
  | { kind: 'chain'; index: number | null }
  | { kind: 'select_card'; indices: number[] | null }
  | { kind: 'select_tribute'; indices: number[] | null }
  | {
      kind: 'select_place';
      places: ReadonlyArray<{ player: number; location: number; sequence: number }>;
    }
  | { kind: 'select_position'; position: number }
  | { kind: 'select_option'; index: number }
  | { kind: 'select_yesno'; yes: boolean }
  | { kind: 'select_effectyn'; yes: boolean }
  | { kind: 'select_sum'; indices: number[] }
  | { kind: 'select_unselect_card'; index: number | null }
  | { kind: 'sort_card'; order: number[] | null }
  | { kind: 'select_counter'; counts: number[] }
  | { kind: 'announce_race'; raceMask: number }
  | { kind: 'announce_attrib'; attribMask: number }
  | { kind: 'announce_number'; index: number }
  | { kind: 'announce_card'; code: number };
