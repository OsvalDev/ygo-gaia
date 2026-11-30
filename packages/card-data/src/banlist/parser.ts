import type { BanlistStatus, Card, CardBanlist } from '@ygo-gaia/deck-core';

const LIMIT_COUNT_TO_STATUS: ReadonlyMap<number, BanlistStatus> = new Map([
  [0, 'forbidden'],
  [1, 'limited'],
  [2, 'semi-limited'],
]);

/**
 * Parses the first list section in a Project Ignis `.lflist.conf` file.
 * In `0TCG.lflist.conf` and `1OCG.lflist.conf`, the top `!` section is the latest active list.
 */
export function parseLfList(content: string): Map<number, BanlistStatus> {
  const result = new Map<number, BanlistStatus>();
  let seenHeader = false;

  for (const rawLine of content.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#') || line.startsWith('$')) {
      continue;
    }
    if (line.startsWith('!')) {
      if (seenHeader) {
        break;
      }
      seenHeader = true;
      continue;
    }

    const match = /^(\d+)\s+([0-2])(?:\s|$)/u.exec(line);
    if (!match) {
      continue;
    }
    const id = Number(match[1]);
    const limitCount = Number(match[2]);
    const status = LIMIT_COUNT_TO_STATUS.get(limitCount);
    if (status !== undefined) {
      result.set(id, status);
    }
  }

  return result;
}

function resolveStatusForCard(
  card: Pick<Card, 'id' | 'alias' | 'name'>,
  cardsById: ReadonlyMap<number, Pick<Card, 'id' | 'alias' | 'name'>>,
  banlistMap: ReadonlyMap<number, BanlistStatus>,
): BanlistStatus {
  const direct = banlistMap.get(card.id);
  if (direct !== undefined) {
    return direct;
  }

  if (card.alias !== null) {
    const aliasCard = cardsById.get(card.alias);
    // Printed-name rule: only alternate artworks sharing the exact printed name inherit banlist status.
    if (aliasCard !== undefined && aliasCard.name === card.name) {
      return banlistMap.get(aliasCard.id) ?? 'unlimited';
    }
  }

  return 'unlimited';
}

export function resolveBanlistForCards(
  cards: ReadonlyArray<Pick<Card, 'id' | 'alias' | 'name'>>,
  tcgMap: ReadonlyMap<number, BanlistStatus>,
  ocgMap: ReadonlyMap<number, BanlistStatus>,
): Map<number, CardBanlist> {
  const cardsById = new Map<number, Pick<Card, 'id' | 'alias' | 'name'>>();
  for (const card of cards) {
    cardsById.set(card.id, card);
  }

  const resolved = new Map<number, CardBanlist>();
  for (const card of cards) {
    resolved.set(card.id, {
      tcg: resolveStatusForCard(card, cardsById, tcgMap),
      ocg: resolveStatusForCard(card, cardsById, ocgMap),
    });
  }

  return resolved;
}
