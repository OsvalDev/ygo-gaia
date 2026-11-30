import type { Card } from './card.js';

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
  };
}

export interface CardsPayload {
  version: string;
  generatedAt: string;
  cards: Card[];
}

export interface ImagesIndex {
  updatedAt: string;
  passcodes: number[];
}
