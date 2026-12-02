import { createHash } from 'node:crypto';

import type { Card, CardManifest, CardsPayload, UpcomingBanlists } from '@ygo-gaia/deck-core';

export interface EngineScriptsInput {
  coreScripts: Readonly<Record<string, string>>;
  cardScriptsSha?: string;
}

export interface BuildManifestOptions {
  cards: ReadonlyArray<Card>;
  babelCdbSha: string;
  lfListsSha: string;
  generatedAt?: string;
  upcomingBanlist?: UpcomingBanlists;
  engineScripts?: EngineScriptsInput;
}

export interface BuiltCardsBundle {
  manifest: CardManifest;
  payload: CardsPayload;
  serializedPayload: string;
  serializedCoreScripts?: string;
}

export function buildCardsBundle(options: BuildManifestOptions): BuiltCardsBundle {
  const sortedCards = [...options.cards].sort((a, b) => a.id - b.id);
  const canonicalCardsJson = JSON.stringify(sortedCards);
  const sha256 = createHash('sha256').update(canonicalCardsJson, 'utf8').digest('hex');

  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const datePrefix = generatedAt.slice(0, 10);
  const version = `${datePrefix}-${sha256.slice(0, 8)}`;

  const hasUpcoming =
    options.upcomingBanlist !== undefined &&
    (options.upcomingBanlist.tcg !== undefined || options.upcomingBanlist.ocg !== undefined);

  const payload: CardsPayload = {
    version,
    generatedAt,
    cards: sortedCards,
    ...(hasUpcoming ? { upcomingBanlist: options.upcomingBanlist } : {}),
  };

  let serializedCoreScripts: string | undefined;
  let engine: CardManifest['engine'];
  if (options.engineScripts !== undefined) {
    serializedCoreScripts = JSON.stringify(options.engineScripts.coreScripts);
    const scriptsSha256 = createHash('sha256').update(serializedCoreScripts, 'utf8').digest('hex');
    const scriptsVersion = options.engineScripts.cardScriptsSha
      ? options.engineScripts.cardScriptsSha.slice(0, 12)
      : scriptsSha256.slice(0, 12);
    engine = {
      cdbUrl: `data/cards.${version}.cdb`,
      scriptsCoreUrl: `scripts/core.${scriptsVersion}.json`,
      scriptsBaseUrl: `scripts/${scriptsVersion}`,
      scriptsSha256,
    };
  }

  const manifest: CardManifest = {
    version,
    generatedAt,
    cardCount: sortedCards.length,
    sha256,
    cardsUrl: `data/cards.${version}.json`,
    imagesBaseUrl: 'images',
    upstream: {
      babelCdbSha: options.babelCdbSha,
      lfListsSha: options.lfListsSha,
      ...(options.engineScripts?.cardScriptsSha !== undefined
        ? { cardScriptsSha: options.engineScripts.cardScriptsSha }
        : {}),
    },
    ...(engine !== undefined ? { engine } : {}),
    ...(hasUpcoming ? { upcomingBanlist: options.upcomingBanlist } : {}),
  };

  return {
    manifest,
    payload,
    serializedPayload: JSON.stringify(payload),
    ...(serializedCoreScripts !== undefined ? { serializedCoreScripts } : {}),
  };
}
