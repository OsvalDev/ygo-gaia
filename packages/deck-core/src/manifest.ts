import type { BanlistStatus, Card } from './card.js';

export interface UpcomingBanlist {
  effectiveDate: string;
  changesByName: Record<string, BanlistStatus>;
}

export interface UpcomingBanlists {
  tcg?: UpcomingBanlist;
  ocg?: UpcomingBanlist;
}

export interface EngineAssetsManifest {
  cdbUrl: string;
  scriptsCoreUrl: string;
  scriptsBaseUrl: string;
  scriptsSha256: string;
}

export interface CardManifest {
  version: string;
  generatedAt: string;
  cardCount: number;
  sha256: string;
  cardsUrl: string;
  imagesBaseUrl: string;
  upstream: {
    babelCdbSha: string;
    lfListsSha: string;
    cardScriptsSha?: string;
  };
  engine?: EngineAssetsManifest;
  upcomingBanlist?: UpcomingBanlists;
}

export interface CardsPayload {
  version: string;
  generatedAt: string;
  cards: Card[];
  upcomingBanlist?: UpcomingBanlists;
}

export interface ImagesIndex {
  updatedAt: string;
  passcodes: number[];
}
