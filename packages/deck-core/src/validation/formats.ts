import type { FormatLegality } from '../card.js';
import type { DeckFormat } from '../deck.js';
import type { UpcomingBanlist, UpcomingBanlists } from '../manifest.js';

export interface FormatRules {
  id: DeckFormat;
  mainMin: number;
  mainMax: number;
  extraMax: number;
  sideMax: number;
  maxCopies: number;
  allowedLegalities: ReadonlyArray<FormatLegality>;
  banlistKey: 'tcg' | 'ocg';
  upcomingBanlist?: UpcomingBanlist;
}

export const TCG_FORMAT_RULES: FormatRules = {
  id: 'tcg',
  mainMin: 40,
  mainMax: 60,
  extraMax: 15,
  sideMax: 15,
  maxCopies: 3,
  allowedLegalities: ['tcg', 'tcg-ocg'],
  banlistKey: 'tcg',
};

export const OCG_FORMAT_RULES: FormatRules = {
  id: 'ocg',
  mainMin: 40,
  mainMax: 60,
  extraMax: 15,
  sideMax: 15,
  maxCopies: 3,
  allowedLegalities: ['ocg', 'tcg-ocg'],
  banlistKey: 'ocg',
};

export function getFormatRules(format: DeckFormat, upcoming?: UpcomingBanlists): FormatRules {
  const base = format === 'ocg' ? OCG_FORMAT_RULES : TCG_FORMAT_RULES;
  const upcomingForFormat = upcoming?.[format];
  if (upcomingForFormat === undefined) {
    return base;
  }
  return {
    ...base,
    upcomingBanlist: upcomingForFormat,
  };
}
