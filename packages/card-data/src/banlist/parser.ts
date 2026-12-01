import type { BanlistStatus, Card, CardBanlist, UpcomingBanlist } from '@ygo-gaia/deck-core';

const LIMIT_COUNT_TO_STATUS: ReadonlyMap<number, BanlistStatus> = new Map([
  [0, 'forbidden'],
  [1, 'limited'],
  [2, 'semi-limited'],
]);

export interface ParsedLfListSection {
  header: string;
  effectiveDate: string | null;
  entries: Map<number, BanlistStatus>;
}

export interface ParsedLfListWithUpcoming {
  active: Map<number, BanlistStatus>;
  upcoming: ParsedLfListSection | null;
}

function parseSectionDate(header: string): string | null {
  const full = /(\d{4})\.(\d{2})\.(\d{2})/u.exec(header);
  if (full?.[1] !== undefined && full[2] !== undefined && full[3] !== undefined) {
    return `${full[1]}-${full[2]}-${full[3]}`;
  }
  const monthOnly = /(\d{4})\.(\d{2})/u.exec(header);
  if (monthOnly?.[1] !== undefined && monthOnly[2] !== undefined) {
    return `${monthOnly[1]}-${monthOnly[2]}-01`;
  }
  return null;
}

function parseLfListSections(content: string): ParsedLfListSection[] {
  const sections: ParsedLfListSection[] = [];
  let current: ParsedLfListSection | null = null;

  for (const rawLine of content.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#') || line.startsWith('$')) {
      continue;
    }
    if (line.startsWith('!')) {
      const header = line.slice(1).trim();
      current = {
        header,
        effectiveDate: parseSectionDate(header),
        entries: new Map<number, BanlistStatus>(),
      };
      sections.push(current);
      continue;
    }

    if (current === null) {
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
      current.entries.set(id, status);
    }
  }

  return sections;
}

/**
 * Parses the first list section in a Project Ignis `.lflist.conf` file.
 * In `0TCG.lflist.conf` and `1OCG.lflist.conf`, the top `!` section is the latest active list.
 */
export function parseLfList(content: string): Map<number, BanlistStatus> {
  const sections = parseLfListSections(content);
  return sections[0]?.entries ?? new Map<number, BanlistStatus>();
}

/**
 * Parses active and optional future-dated upcoming banlist sections relative to `referenceDate` (`YYYY-MM-DD`).
 */
export function parseLfListWithUpcoming(
  content: string,
  referenceDate: string = new Date().toISOString().slice(0, 10),
): ParsedLfListWithUpcoming {
  const sections = parseLfListSections(content);
  if (sections.length === 0) {
    return { active: new Map<number, BanlistStatus>(), upcoming: null };
  }

  const futureSections = sections
    .filter((s) => s.effectiveDate !== null && s.effectiveDate > referenceDate)
    .sort((a, b) => (a.effectiveDate ?? '').localeCompare(b.effectiveDate ?? ''));

  const activeSection =
    sections.find((s) => s.effectiveDate === null || s.effectiveDate <= referenceDate) ??
    sections[0];

  return {
    active: activeSection?.entries ?? new Map<number, BanlistStatus>(),
    upcoming: futureSections[0] ?? null,
  };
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

export function resolveUpcomingBanlist(
  cards: ReadonlyArray<Pick<Card, 'id' | 'alias' | 'name'>>,
  activeMap: ReadonlyMap<number, BanlistStatus>,
  upcomingSection: ParsedLfListSection | null,
): UpcomingBanlist | undefined {
  if (upcomingSection === null || upcomingSection.effectiveDate === null) {
    return undefined;
  }

  const cardsById = new Map<number, Pick<Card, 'id' | 'alias' | 'name'>>();
  for (const card of cards) {
    cardsById.set(card.id, card);
  }

  const changesByName: Record<string, BanlistStatus> = {};
  for (const card of cards) {
    const currentStatus = resolveStatusForCard(card, cardsById, activeMap);
    const nextStatus = resolveStatusForCard(card, cardsById, upcomingSection.entries);
    if (currentStatus !== nextStatus && changesByName[card.name] === undefined) {
      changesByName[card.name] = nextStatus;
    }
  }

  if (Object.keys(changesByName).length === 0) {
    return undefined;
  }

  return {
    effectiveDate: upcomingSection.effectiveDate,
    changesByName,
  };
}
