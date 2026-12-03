import type { BanlistStatus, Card, CardStat, FormatLegality, FrameType } from '@ygo-gaia/deck-core';

export type CardSortField = 'relevance' | 'name' | 'atk' | 'def' | 'level';
export type SortDirection = 'asc' | 'desc';
export type ResultsViewMode = 'grid' | 'list';

export interface CardFilterState {
  query: string;
  frames: FrameType[];
  attributes: string[];
  races: string[];
  levels: number[];
  pendulumScales: number[];
  atkMin: number | null;
  atkMax: number | null;
  includeUnknownAtk: boolean;
  defMin: number | null;
  defMax: number | null;
  includeUnknownDef: boolean;
  archetypes: string[];
  format: 'tcg' | 'ocg';
  banlistStatuses: BanlistStatus[];
  legalities: FormatLegality[];
  sortBy: CardSortField;
  sortDir: SortDirection;
  viewMode: ResultsViewMode;
  selectedCardId: number | null;
}

export const DEFAULT_FILTER_STATE: CardFilterState = {
  query: '',
  frames: [],
  attributes: [],
  races: [],
  levels: [],
  pendulumScales: [],
  atkMin: null,
  atkMax: null,
  includeUnknownAtk: false,
  defMin: null,
  defMax: null,
  includeUnknownDef: false,
  archetypes: [],
  format: 'tcg',
  banlistStatuses: [],
  legalities: [],
  sortBy: 'name',
  sortDir: 'asc',
  viewMode: 'grid',
  selectedCardId: null,
};

function matchesStatRange(
  stat: CardStat,
  min: number | null,
  max: number | null,
  includeUnknown: boolean,
): boolean {
  if (min === null && max === null) {
    return true;
  }
  if (stat === null) {
    return false;
  }
  if (stat === 'unknown') {
    return includeUnknown;
  }
  if (min !== null && stat < min) {
    return false;
  }
  if (max !== null && stat > max) {
    return false;
  }
  return true;
}

function getCardLevelLikeValue(card: Card): number | null {
  return card.level ?? card.rank ?? card.linkRating;
}

/** True when `card` is an alternate-art / overframe printing aliasing a same-named base card. */
export function isAlternateArtVariant(card: Card, cardsById: ReadonlyMap<number, Card>): boolean {
  if (card.isToken || card.alias === null) {
    return false;
  }
  const baseCard = cardsById.get(card.alias);
  return baseCard !== undefined && baseCard.name === card.name;
}

/** Filters catalog cards for `/cards`, hiding Tokens and redundant imageless alt-art variants. */
export function filterSearchVisibleCards(cards: ReadonlyArray<Card>): Card[] {
  const cardsById = new Map<number, Card>();
  for (const card of cards) {
    cardsById.set(card.id, card);
  }

  return cards.filter((card) => {
    if (card.isToken) {
      return false;
    }
    if (
      isAlternateArtVariant(card, cardsById) &&
      card.image.small === null &&
      card.alias !== null
    ) {
      const baseCard = cardsById.get(card.alias);
      if (baseCard !== undefined && baseCard.image.small !== null) {
        return false;
      }
    }
    return true;
  });
}

export function filterCards(
  cards: ReadonlyArray<Card>,
  state: CardFilterState,
  matchingIds: ReadonlySet<number> | null,
): Card[] {
  const frameSet = state.frames.length > 0 ? new Set(state.frames) : null;
  const attrSet = state.attributes.length > 0 ? new Set(state.attributes) : null;
  const raceSet = state.races.length > 0 ? new Set(state.races) : null;
  const levelSet = state.levels.length > 0 ? new Set(state.levels) : null;
  const scaleSet = state.pendulumScales.length > 0 ? new Set(state.pendulumScales) : null;
  const archetypeSet = state.archetypes.length > 0 ? new Set(state.archetypes) : null;
  const banlistSet = state.banlistStatuses.length > 0 ? new Set(state.banlistStatuses) : null;
  const legalitySet = state.legalities.length > 0 ? new Set(state.legalities) : null;

  return cards.filter((card) => {
    if (matchingIds !== null && !matchingIds.has(card.id)) {
      return false;
    }
    if (frameSet !== null && !frameSet.has(card.frameType)) {
      return false;
    }
    if (attrSet !== null && (card.attribute === null || !attrSet.has(card.attribute))) {
      return false;
    }
    if (raceSet !== null && (card.race === null || !raceSet.has(card.race))) {
      return false;
    }
    if (levelSet !== null) {
      const levelLike = getCardLevelLikeValue(card);
      if (levelLike === null || !levelSet.has(levelLike)) {
        return false;
      }
    }
    if (scaleSet !== null && (card.pendulumScale === null || !scaleSet.has(card.pendulumScale))) {
      return false;
    }
    if (!matchesStatRange(card.atk, state.atkMin, state.atkMax, state.includeUnknownAtk)) {
      return false;
    }
    if (!matchesStatRange(card.def, state.defMin, state.defMax, state.includeUnknownDef)) {
      return false;
    }
    if (archetypeSet !== null && !card.archetypes.some((arch) => archetypeSet.has(arch))) {
      return false;
    }
    if (banlistSet !== null) {
      const status = state.format === 'ocg' ? card.banlist.ocg : card.banlist.tcg;
      if (!banlistSet.has(status)) {
        return false;
      }
    }
    if (legalitySet !== null && !legalitySet.has(card.formatLegality)) {
      return false;
    }
    return true;
  });
}

function statToSortNumber(stat: CardStat, direction: SortDirection): number {
  if (typeof stat === 'number') {
    return stat;
  }
  return direction === 'asc' ? Number.MAX_SAFE_INTEGER : Number.MIN_SAFE_INTEGER;
}

export function sortCards(
  cards: ReadonlyArray<Card>,
  sortBy: CardSortField,
  sortDir: SortDirection,
  relevanceRank?: ReadonlyMap<number, number>,
): Card[] {
  const factor = sortDir === 'asc' ? 1 : -1;
  return [...cards].sort((a, b) => {
    if (sortBy === 'relevance' && relevanceRank !== undefined) {
      const rankA = relevanceRank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rankB = relevanceRank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
    }
    if (sortBy === 'atk') {
      const diff = statToSortNumber(a.atk, sortDir) - statToSortNumber(b.atk, sortDir);
      if (diff !== 0) {
        return diff * factor;
      }
    }
    if (sortBy === 'def') {
      const diff = statToSortNumber(a.def, sortDir) - statToSortNumber(b.def, sortDir);
      if (diff !== 0) {
        return diff * factor;
      }
    }
    if (sortBy === 'level') {
      const lvlA = getCardLevelLikeValue(a) ?? -1;
      const lvlB = getCardLevelLikeValue(b) ?? -1;
      if (lvlA !== lvlB) {
        return (lvlA - lvlB) * factor;
      }
    }
    return a.name.localeCompare(b.name) * (sortBy === 'name' ? factor : 1);
  });
}

function parseListParam(value: string | null): string[] {
  if (value === null || value.trim().length === 0) {
    return [];
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseNumberListParam(value: string | null): number[] {
  return parseListParam(value)
    .map((item) => Number(item))
    .filter((n) => Number.isInteger(n) && n >= 0);
}

function parseOptionalInt(value: string | null): number | null {
  if (value === null || value.trim().length === 0) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function parseFilterParams(searchParams: URLSearchParams): CardFilterState {
  const format = searchParams.get('fmt') === 'ocg' ? 'ocg' : 'tcg';
  const rawSort = searchParams.get('sort');
  const sortBy: CardSortField =
    rawSort === 'relevance' ||
    rawSort === 'name' ||
    rawSort === 'atk' ||
    rawSort === 'def' ||
    rawSort === 'level'
      ? rawSort
      : DEFAULT_FILTER_STATE.sortBy;
  const sortDir: SortDirection = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';
  const viewMode: ResultsViewMode = searchParams.get('view') === 'list' ? 'list' : 'grid';

  return {
    query: searchParams.get('q') ?? '',
    frames: parseListParam(searchParams.get('frame')) as FrameType[],
    attributes: parseListParam(searchParams.get('attr')),
    races: parseListParam(searchParams.get('race')),
    levels: parseNumberListParam(searchParams.get('lvl')),
    pendulumScales: parseNumberListParam(searchParams.get('scale')),
    atkMin: parseOptionalInt(searchParams.get('atkMin')),
    atkMax: parseOptionalInt(searchParams.get('atkMax')),
    includeUnknownAtk: searchParams.get('atkUnknown') === '1',
    defMin: parseOptionalInt(searchParams.get('defMin')),
    defMax: parseOptionalInt(searchParams.get('defMax')),
    includeUnknownDef: searchParams.get('defUnknown') === '1',
    archetypes: parseListParam(searchParams.get('arch')),
    format,
    banlistStatuses: parseListParam(searchParams.get('ban')) as BanlistStatus[],
    legalities: parseListParam(searchParams.get('leg')) as FormatLegality[],
    sortBy,
    sortDir,
    viewMode,
    selectedCardId: parseOptionalInt(searchParams.get('card')),
  };
}

export function serializeFilterParams(state: CardFilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.query.trim().length > 0) {
    params.set('q', state.query);
  }
  if (state.frames.length > 0) {
    params.set('frame', state.frames.join(','));
  }
  if (state.attributes.length > 0) {
    params.set('attr', state.attributes.join(','));
  }
  if (state.races.length > 0) {
    params.set('race', state.races.join(','));
  }
  if (state.levels.length > 0) {
    params.set('lvl', state.levels.join(','));
  }
  if (state.pendulumScales.length > 0) {
    params.set('scale', state.pendulumScales.join(','));
  }
  if (state.atkMin !== null) {
    params.set('atkMin', String(state.atkMin));
  }
  if (state.atkMax !== null) {
    params.set('atkMax', String(state.atkMax));
  }
  if (state.includeUnknownAtk) {
    params.set('atkUnknown', '1');
  }
  if (state.defMin !== null) {
    params.set('defMin', String(state.defMin));
  }
  if (state.defMax !== null) {
    params.set('defMax', String(state.defMax));
  }
  if (state.includeUnknownDef) {
    params.set('defUnknown', '1');
  }
  if (state.archetypes.length > 0) {
    params.set('arch', state.archetypes.join(','));
  }
  if (state.format !== DEFAULT_FILTER_STATE.format) {
    params.set('fmt', state.format);
  }
  if (state.banlistStatuses.length > 0) {
    params.set('ban', state.banlistStatuses.join(','));
  }
  if (state.legalities.length > 0) {
    params.set('leg', state.legalities.join(','));
  }
  if (state.sortBy !== DEFAULT_FILTER_STATE.sortBy) {
    params.set('sort', state.sortBy);
  }
  if (state.sortDir !== DEFAULT_FILTER_STATE.sortDir) {
    params.set('dir', state.sortDir);
  }
  if (state.viewMode !== DEFAULT_FILTER_STATE.viewMode) {
    params.set('view', state.viewMode);
  }
  if (state.selectedCardId !== null) {
    params.set('card', String(state.selectedCardId));
  }
  return params;
}

export function hasActiveFilters(state: CardFilterState): boolean {
  return (
    state.query.trim().length > 0 ||
    state.frames.length > 0 ||
    state.attributes.length > 0 ||
    state.races.length > 0 ||
    state.levels.length > 0 ||
    state.pendulumScales.length > 0 ||
    state.atkMin !== null ||
    state.atkMax !== null ||
    state.includeUnknownAtk ||
    state.defMin !== null ||
    state.defMax !== null ||
    state.includeUnknownDef ||
    state.archetypes.length > 0 ||
    state.banlistStatuses.length > 0 ||
    state.legalities.length > 0
  );
}
