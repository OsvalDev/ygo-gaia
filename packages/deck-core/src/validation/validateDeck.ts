import { isExtraDeckFrame, type BanlistStatus, type Card } from '../card.js';
import type { DeckLists, DeckZone } from '../deck.js';

import type { FormatRules } from './formats.js';

export type ValidationSeverity = 'error' | 'warning';

export type ValidationCode =
  | 'main-size'
  | 'extra-size'
  | 'side-size'
  | 'copy-limit'
  | 'forbidden'
  | 'limit-exceeded'
  | 'format-illegal'
  | 'wrong-zone'
  | 'unplayable-card'
  | 'unknown-card'
  | 'banlist-upcoming-change';

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: ValidationCode;
  cardIds: number[];
  messageKey: string;
  params: Record<string, string | number>;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

const BANLIST_ALLOWED_COPIES: Record<BanlistStatus, number> = {
  forbidden: 0,
  limited: 1,
  'semi-limited': 2,
  unlimited: 3,
};

function resolvePrintedName(card: Card, cardIndex: ReadonlyMap<number, Card>): string {
  if (card.alias !== null) {
    const aliasCard = cardIndex.get(card.alias);
    // Printed-name rule: only alternate arts sharing the exact printed name share copy limits/banlist.
    if (aliasCard !== undefined && aliasCard.name === card.name) {
      return aliasCard.name;
    }
  }
  return card.name;
}

interface PrintedGroup {
  name: string;
  count: number;
  cardIds: number[];
  representative: Card;
}

function checkZoneCard(
  zone: DeckZone,
  cardId: number,
  cardIndex: ReadonlyMap<number, Card>,
  formatRules: FormatRules,
  issues: ValidationIssue[],
  unknownIds: Set<number>,
  tokenIds: Set<number>,
  wrongZoneIds: Set<number>,
  illegalFormatIds: Set<number>,
  groups: Map<string, PrintedGroup>,
): void {
  const card = cardIndex.get(cardId);
  if (card === undefined) {
    if (!unknownIds.has(cardId)) {
      unknownIds.add(cardId);
      issues.push({
        severity: 'warning',
        code: 'unknown-card',
        cardIds: [cardId],
        messageKey: 'validation.unknownCard',
        params: { cardId },
      });
    }
    return;
  }

  if (card.isToken) {
    if (!tokenIds.has(cardId)) {
      tokenIds.add(cardId);
      issues.push({
        severity: 'error',
        code: 'unplayable-card',
        cardIds: [cardId],
        messageKey: 'validation.unplayableCard',
        params: { cardName: card.name },
      });
    }
    return;
  }

  const isExtra = isExtraDeckFrame(card.frameType);
  if (
    ((zone === 'main' && isExtra) || (zone === 'extra' && !isExtra)) &&
    !wrongZoneIds.has(cardId)
  ) {
    wrongZoneIds.add(cardId);
    issues.push({
      severity: 'error',
      code: 'wrong-zone',
      cardIds: [cardId],
      messageKey: 'validation.wrongZone',
      params: { cardName: card.name, zone },
    });
  }

  if (
    !formatRules.allowedLegalities.includes(card.formatLegality) &&
    !illegalFormatIds.has(cardId)
  ) {
    illegalFormatIds.add(cardId);
    issues.push({
      severity: 'error',
      code: 'format-illegal',
      cardIds: [cardId],
      messageKey: 'validation.formatIllegal',
      params: { cardName: card.name, format: formatRules.id.toUpperCase() },
    });
  }

  const printedName = resolvePrintedName(card, cardIndex);
  const existing = groups.get(printedName);
  if (existing === undefined) {
    groups.set(printedName, {
      name: printedName,
      count: 1,
      cardIds: [cardId],
      representative: card,
    });
  } else {
    existing.count += 1;
    if (!existing.cardIds.includes(cardId)) {
      existing.cardIds.push(cardId);
    }
  }
}

export function validateDeck(
  deck: DeckLists,
  cardIndex: ReadonlyMap<number, Card>,
  formatRules: FormatRules,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (deck.main.length < formatRules.mainMin || deck.main.length > formatRules.mainMax) {
    issues.push({
      severity: 'error',
      code: 'main-size',
      cardIds: [],
      messageKey: 'validation.mainSize',
      params: {
        count: deck.main.length,
        min: formatRules.mainMin,
        max: formatRules.mainMax,
      },
    });
  }

  if (deck.extra.length > formatRules.extraMax) {
    issues.push({
      severity: 'error',
      code: 'extra-size',
      cardIds: [],
      messageKey: 'validation.extraSize',
      params: {
        count: deck.extra.length,
        max: formatRules.extraMax,
      },
    });
  }

  if (deck.side.length > formatRules.sideMax) {
    issues.push({
      severity: 'error',
      code: 'side-size',
      cardIds: [],
      messageKey: 'validation.sideSize',
      params: {
        count: deck.side.length,
        max: formatRules.sideMax,
      },
    });
  }

  const unknownIds = new Set<number>();
  const tokenIds = new Set<number>();
  const wrongZoneIds = new Set<number>();
  const illegalFormatIds = new Set<number>();
  const groups = new Map<string, PrintedGroup>();

  const zones: ReadonlyArray<[DeckZone, ReadonlyArray<number>]> = [
    ['main', deck.main],
    ['extra', deck.extra],
    ['side', deck.side],
  ];

  for (const [zone, ids] of zones) {
    for (const cardId of ids) {
      checkZoneCard(
        zone,
        cardId,
        cardIndex,
        formatRules,
        issues,
        unknownIds,
        tokenIds,
        wrongZoneIds,
        illegalFormatIds,
        groups,
      );
    }
  }

  for (const group of groups.values()) {
    if (group.count > formatRules.maxCopies) {
      issues.push({
        severity: 'error',
        code: 'copy-limit',
        cardIds: group.cardIds,
        messageKey: 'validation.copyLimit',
        params: {
          cardName: group.name,
          count: group.count,
          max: formatRules.maxCopies,
        },
      });
    }

    const status = group.representative.banlist[formatRules.banlistKey];
    const allowed = BANLIST_ALLOWED_COPIES[status];
    if (status === 'forbidden') {
      issues.push({
        severity: 'error',
        code: 'forbidden',
        cardIds: group.cardIds,
        messageKey: 'validation.forbidden',
        params: {
          cardName: group.name,
          format: formatRules.id.toUpperCase(),
        },
      });
    } else if (group.count > allowed) {
      issues.push({
        severity: 'error',
        code: 'limit-exceeded',
        cardIds: group.cardIds,
        messageKey: 'validation.limitExceeded',
        params: {
          cardName: group.name,
          count: group.count,
          allowed,
          status,
        },
      });
    }

    const upcoming = formatRules.upcomingBanlist;
    if (upcoming !== undefined) {
      const nextStatus = upcoming.changesByName[group.name];
      if (nextStatus !== undefined && nextStatus !== status) {
        issues.push({
          severity: 'warning',
          code: 'banlist-upcoming-change',
          cardIds: group.cardIds,
          messageKey: 'validation.banlistUpcomingChange',
          params: {
            cardName: group.name,
            currentStatus: status,
            upcomingStatus: nextStatus,
            effectiveDate: upcoming.effectiveDate,
          },
        });
      }
    }
  }

  return {
    valid: issues.every((issue) => issue.severity !== 'error'),
    issues,
  };
}
