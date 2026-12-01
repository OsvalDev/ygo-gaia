import {
  createSandboxState,
  deriveStepPrng,
  findCardLocation,
  getSingleSlotCard,
  isFieldZoneRef,
  isMonsterZone,
  isPileZone,
  isSameZoneRef,
  isSingleSlotZone,
  setSingleSlotCard,
} from './board.js';
import type {
  BoardCardInstance,
  CardPosition,
  DuelPhase,
  SandboxAction,
  SandboxState,
  TokenSpec,
  ZoneRef,
} from './types.js';

function removeFromLocation(
  state: SandboxState,
  instanceId: string,
): {
  nextState: SandboxState;
  card: BoardCardInstance | null;
  sourceRef: ZoneRef | null;
} {
  const loc = findCardLocation(state, instanceId);
  if (loc === null) {
    return { nextState: state, card: null, sourceRef: null };
  }
  if (isSingleSlotZone(loc.ref)) {
    return {
      nextState: setSingleSlotCard(state, loc.ref, null),
      card: loc.card,
      sourceRef: loc.ref,
    };
  }
  const pile = loc.ref.zone;
  return {
    nextState: {
      ...state,
      [pile]: state[pile].filter((c) => c.instanceId !== instanceId),
    },
    card: loc.card,
    sourceRef: loc.ref,
  };
}

function mapCardInZone(
  state: SandboxState,
  instanceId: string,
  updater: (card: BoardCardInstance) => BoardCardInstance,
): SandboxState {
  const loc = findCardLocation(state, instanceId);
  if (loc === null) {
    return state;
  }
  const updated = updater(loc.card);
  if (isSingleSlotZone(loc.ref)) {
    return setSingleSlotCard(state, loc.ref, updated);
  }
  const pile = loc.ref.zone;
  return {
    ...state,
    [pile]: state[pile].map((c) => (c.instanceId === instanceId ? updated : c)),
  };
}

function resetCardForNonField(card: BoardCardInstance): BoardCardInstance {
  return {
    ...card,
    position: 'attack',
    orientation: 'face-up',
    counters: {},
    xyzMaterials: [],
  };
}

function placeIntoPile(
  state: SandboxState,
  pile: 'gy' | 'banished' | 'mainDeck' | 'extraDeck' | 'hand',
  card: BoardCardInstance,
  position: 'top' | 'bottom' = 'top',
): SandboxState {
  const sanitized = resetCardForNonField(card);
  const existing = state[pile];
  const nextPile =
    pile === 'mainDeck' && position === 'bottom'
      ? [...existing, sanitized]
      : [sanitized, ...existing];
  return {
    ...state,
    [pile]: nextPile,
  };
}

function detachMaterialsToGy(
  state: SandboxState,
  materials: ReadonlyArray<BoardCardInstance>,
): SandboxState {
  if (materials.length === 0) {
    return state;
  }
  const nonTokens = materials.filter((m) => !m.isToken).map((m) => resetCardForNonField(m));
  return {
    ...state,
    gy: [...nonTokens, ...state.gy],
  };
}

export function shuffleMainDeck(state: SandboxState): SandboxState {
  const prng = deriveStepPrng(state.seed, state.rngStep);
  const copy = [...state.mainDeck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(prng.next() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return {
    ...state,
    rngStep: state.rngStep + 1,
    mainDeck: copy,
  };
}

export function drawFromMainDeck(state: SandboxState, count: 1 | 5 | 6): SandboxState {
  if (state.mainDeck.length === 0 || count <= 0) {
    return state;
  }
  const actual = Math.min(count, state.mainDeck.length);
  const drawn = state.mainDeck.slice(0, actual).map(resetCardForNonField);
  return {
    ...state,
    mainDeck: state.mainDeck.slice(actual),
    hand: [...state.hand, ...drawn],
  };
}

export function millTopCard(state: SandboxState): SandboxState {
  const top = state.mainDeck[0];
  if (top === undefined) {
    return state;
  }
  return {
    ...state,
    mainDeck: state.mainDeck.slice(1),
    gy: [resetCardForNonField(top), ...state.gy],
  };
}

export function moveCard(
  state: SandboxState,
  instanceId: string,
  target: ZoneRef,
  position: 'top' | 'bottom' = 'top',
): SandboxState {
  const loc = findCardLocation(state, instanceId);
  if (loc === null) {
    return state;
  }
  if (isSameZoneRef(loc.ref, target) && isSingleSlotZone(target)) {
    return state;
  }

  // Tokens are deleted rather than entering non-field piles (AC-3.2).
  if (loc.card.isToken && !isFieldZoneRef(target)) {
    return removeFromLocation(state, instanceId).nextState;
  }

  if (isSingleSlotZone(target)) {
    const occupant = getSingleSlotCard(state, target);
    if (occupant !== null) {
      // Swap only when moving between two single-slot zones.
      if (isSingleSlotZone(loc.ref)) {
        const afterSource = setSingleSlotCard(state, loc.ref, occupant);
        return setSingleSlotCard(afterSource, target, loc.card);
      }
      return state;
    }

    const { nextState } = removeFromLocation(state, instanceId);
    const movedCard: BoardCardInstance = isFieldZoneRef(loc.ref)
      ? loc.card
      : { ...loc.card, position: 'attack', orientation: 'face-up' };
    return setSingleSlotCard(nextState, target, movedCard);
  }

  // Moving to a pile zone: detach any Xyz materials to GY so non-token cards are conserved.
  const { nextState } = removeFromLocation(state, instanceId);
  const afterMaterials = detachMaterialsToGy(nextState, loc.card.xyzMaterials);
  return placeIntoPile(afterMaterials, target.zone, loc.card, position);
}

export function setCardPosition(
  state: SandboxState,
  instanceId: string,
  position: CardPosition,
): SandboxState {
  return mapCardInZone(state, instanceId, (card) => ({ ...card, position }));
}

export function toggleCardOrientation(state: SandboxState, instanceId: string): SandboxState {
  return mapCardInZone(state, instanceId, (card) => ({
    ...card,
    orientation: card.orientation === 'face-up' ? 'face-down' : 'face-up',
  }));
}

export function adjustCardCounter(
  state: SandboxState,
  instanceId: string,
  counterName: string,
  delta: number,
): SandboxState {
  const trimmed = counterName.trim();
  if (trimmed.length === 0 || !Number.isFinite(delta)) {
    return state;
  }
  return mapCardInZone(state, instanceId, (card) => {
    const prev = card.counters[trimmed] ?? 0;
    const nextVal = Math.max(0, prev + Math.trunc(delta));
    if (nextVal <= 0) {
      const nextCounters: Record<string, number> = {};
      for (const [k, v] of Object.entries(card.counters)) {
        if (k !== trimmed) {
          nextCounters[k] = v;
        }
      }
      return { ...card, counters: nextCounters };
    }
    return { ...card, counters: { ...card.counters, [trimmed]: nextVal } };
  });
}

export function setCardNote(state: SandboxState, instanceId: string, note: string): SandboxState {
  return mapCardInZone(state, instanceId, (card) => ({ ...card, note }));
}

export function attachXyzMaterial(
  state: SandboxState,
  materialInstanceId: string,
  hostInstanceId: string,
): SandboxState {
  if (materialInstanceId === hostInstanceId) {
    return state;
  }
  const hostLoc = findCardLocation(state, hostInstanceId);
  const matLoc = findCardLocation(state, materialInstanceId);
  if (hostLoc === null || matLoc === null || matLoc.card.isToken) {
    return state;
  }
  if (!isMonsterZone(hostLoc.ref)) {
    return state;
  }

  const { nextState } = removeFromLocation(state, materialInstanceId);
  const flattenedMaterials = [
    resetCardForNonField(matLoc.card),
    ...matLoc.card.xyzMaterials.filter((m) => !m.isToken).map(resetCardForNonField),
  ];

  return mapCardInZone(nextState, hostInstanceId, (host) => ({
    ...host,
    xyzMaterials: [...host.xyzMaterials, ...flattenedMaterials],
  }));
}

export function detachXyzMaterial(
  state: SandboxState,
  hostInstanceId: string,
  materialInstanceId: string,
  target: ZoneRef,
): SandboxState {
  const hostLoc = findCardLocation(state, hostInstanceId);
  if (hostLoc === null) {
    return state;
  }
  const material = hostLoc.card.xyzMaterials.find((m) => m.instanceId === materialInstanceId);
  if (material === undefined) {
    return state;
  }

  if (isSingleSlotZone(target) && getSingleSlotCard(state, target) !== null) {
    return state;
  }

  const updatedState = mapCardInZone(state, hostInstanceId, (host) => ({
    ...host,
    xyzMaterials: host.xyzMaterials.filter((m) => m.instanceId !== materialInstanceId),
  }));

  if (isSingleSlotZone(target)) {
    return setSingleSlotCard(updatedState, target, {
      ...material,
      position: 'attack',
      orientation: 'face-up',
    });
  }

  return placeIntoPile(updatedState, target.zone, material);
}

export function spawnToken(state: SandboxState, target: ZoneRef, spec: TokenSpec): SandboxState {
  if (!isMonsterZone(target)) {
    return state;
  }
  if (getSingleSlotCard(state, target) !== null) {
    return state;
  }
  const nextCounter = state.tokenCounter + 1;
  const token: BoardCardInstance = {
    instanceId: `token-${String(nextCounter)}`,
    cardId: 0,
    position: 'attack',
    orientation: 'face-up',
    counters: {},
    note: '',
    xyzMaterials: [],
    isToken: true,
    tokenSpec: {
      ...spec,
      name: spec.name.trim() || 'Token',
    },
  };
  return setSingleSlotCard({ ...state, tokenCounter: nextCounter }, target, token);
}

export function removeToken(state: SandboxState, instanceId: string): SandboxState {
  const loc = findCardLocation(state, instanceId);
  if (loc === null || !loc.card.isToken) {
    return state;
  }
  return removeFromLocation(state, instanceId).nextState;
}

export function updateLp(state: SandboxState, lp: number): SandboxState {
  if (!Number.isFinite(lp)) {
    return state;
  }
  return {
    ...state,
    utilities: {
      ...state.utilities,
      lp: Math.max(0, Math.trunc(lp)),
    },
  };
}

export function flipCoin(state: SandboxState): SandboxState {
  const prng = deriveStepPrng(state.seed, state.rngStep);
  const result = prng.next() < 0.5 ? 'heads' : 'tails';
  return {
    ...state,
    rngStep: state.rngStep + 1,
    utilities: {
      ...state.utilities,
      lastCoin: result,
    },
  };
}

export function rollDie(state: SandboxState): SandboxState {
  const prng = deriveStepPrng(state.seed, state.rngStep);
  const roll = (Math.floor(prng.next() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
  return {
    ...state,
    rngStep: state.rngStep + 1,
    utilities: {
      ...state.utilities,
      lastDie: roll,
    },
  };
}

export function setPhase(state: SandboxState, phase: DuelPhase): SandboxState {
  return {
    ...state,
    utilities: {
      ...state.utilities,
      phase,
    },
  };
}

export function nextTurn(state: SandboxState): SandboxState {
  return {
    ...state,
    utilities: {
      ...state.utilities,
      turn: state.utilities.turn + 1,
      phase: 'DP',
    },
  };
}

export function resetSandbox(state: SandboxState, seed?: number): SandboxState {
  return createSandboxState(
    {
      id: state.deckId,
      main: [...state.initialMainDeckIds],
      extra: [...state.initialExtraDeckIds],
    },
    { seed: seed ?? state.seed, shuffle: true },
  );
}

/** Purely applies any `SandboxAction` to a `SandboxState` (single source of truth for live + replay). */
export function applySandboxAction(state: SandboxState, action: SandboxAction): SandboxState {
  switch (action.type) {
    case 'shuffleMainDeck':
      return shuffleMainDeck(state);
    case 'draw':
      return drawFromMainDeck(state, action.count);
    case 'millTop':
      return millTopCard(state);
    case 'moveCard':
      return moveCard(state, action.instanceId, action.target, action.position);
    case 'setPosition':
      return setCardPosition(state, action.instanceId, action.position);
    case 'toggleOrientation':
      return toggleCardOrientation(state, action.instanceId);
    case 'adjustCounter':
      return adjustCardCounter(state, action.instanceId, action.counterName, action.delta);
    case 'setNote':
      return setCardNote(state, action.instanceId, action.note);
    case 'attachXyzMaterial':
      return attachXyzMaterial(state, action.materialInstanceId, action.hostInstanceId);
    case 'detachXyzMaterial':
      return detachXyzMaterial(
        state,
        action.hostInstanceId,
        action.materialInstanceId,
        action.target,
      );
    case 'spawnToken':
      return spawnToken(state, action.target, action.spec);
    case 'removeToken':
      return removeToken(state, action.instanceId);
    case 'adjustLp':
      return updateLp(state, state.utilities.lp + action.delta);
    case 'setLp':
      return updateLp(state, action.lp);
    case 'halveLp':
      return updateLp(state, Math.ceil(state.utilities.lp / 2));
    case 'flipCoin':
      return flipCoin(state);
    case 'rollDie':
      return rollDie(state);
    case 'setPhase':
      return setPhase(state, action.phase);
    case 'nextTurn':
      return nextTurn(state);
    case 'reset':
      return resetSandbox(state, action.seed);
  }
}

export function isValidTargetForPileOrSlot(ref: ZoneRef): boolean {
  return isSingleSlotZone(ref) || isPileZone(ref);
}
