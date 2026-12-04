import type { Card, CardBanlist, CardImageKeys } from '@ygo-gaia/deck-core';

import type { NormalizedCdbCard } from '../cdb/decode.js';

export interface YgoProDeckImageEntry {
  id: number;
  image_url: string;
  image_url_small?: string;
  image_url_cropped?: string;
}

export interface YgoProDeckCardEntry {
  id: number;
  name: string;
  archetype?: string;
  card_images?: YgoProDeckImageEntry[];
}

export const DEFAULT_FALLBACK_IMAGE_TEMPLATES: ReadonlyArray<string> = [
  'https://cdn.233.momobako.com/ygoimg/en/{id}.webp',
  'https://cdn.233.momobako.com/ygoimg/jp/{id}.webp',
];

export function parseFallbackImageTemplates(raw: string | undefined): string[] {
  if (raw === undefined) {
    return [];
  }
  const templates = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  for (const template of templates) {
    if (!template.includes('{id}')) {
      throw new Error(`Fallback image template must include "{id}" placeholder: ${template}`);
    }
  }
  return templates;
}

export interface ImageSourceUrls {
  fullUrl: string | null;
  croppedUrl: string | null;
  fallbackFullUrls?: ReadonlyArray<string>;
}

export interface MergeResult {
  cards: Card[];
  imageSources: Map<number, ImageSourceUrls>;
}

function buildImageSourceIndex(ygoProDeckCards: ReadonlyArray<YgoProDeckCardEntry>): {
  archetypeById: Map<number, string>;
  sourcesById: Map<number, ImageSourceUrls>;
} {
  const archetypeById = new Map<number, string>();
  const sourcesById = new Map<number, ImageSourceUrls>();

  for (const entry of ygoProDeckCards) {
    if (entry.archetype !== undefined && entry.archetype.trim().length > 0) {
      archetypeById.set(entry.id, entry.archetype.trim());
    }
    if (entry.card_images !== undefined) {
      for (const img of entry.card_images) {
        if (entry.archetype !== undefined && entry.archetype.trim().length > 0) {
          archetypeById.set(img.id, entry.archetype.trim());
        }
        // Never use image_url_small from YGOPRODeck; small is resized locally from full.
        sourcesById.set(img.id, {
          fullUrl: img.image_url,
          croppedUrl: img.image_url_cropped ?? null,
        });
      }
    }
  }

  return { archetypeById, sourcesById };
}

function resolveImageKeys(
  id: number,
  source: ImageSourceUrls | undefined,
  availablePasscodes: ReadonlySet<number>,
): CardImageKeys {
  if (!availablePasscodes.has(id)) {
    return { small: null, large: null, cropped: null };
  }
  return {
    small: `images/small/${String(id)}.webp`,
    large: `images/large/${String(id)}.webp`,
    cropped: source?.croppedUrl != null ? `images/cropped/${String(id)}.webp` : null,
  };
}

export function mergeCardMetadata(params: {
  cdbCards: ReadonlyArray<NormalizedCdbCard>;
  banlists: ReadonlyMap<number, CardBanlist>;
  ygoProDeckCards: ReadonlyArray<YgoProDeckCardEntry>;
  availableImagePasscodes: ReadonlySet<number>;
  fallbackImageTemplates?: ReadonlyArray<string>;
}): MergeResult {
  const { archetypeById, sourcesById } = buildImageSourceIndex(params.ygoProDeckCards);
  const fallbackTemplates = params.fallbackImageTemplates ?? [];
  const cards: Card[] = [];
  const imageSources = new Map<number, ImageSourceUrls>();

  for (const raw of params.cdbCards) {
    const primary = sourcesById.get(raw.id);
    const fallbackFullUrls = fallbackTemplates.map((tpl) => tpl.replaceAll('{id}', String(raw.id)));
    let source: ImageSourceUrls | undefined;
    if (primary !== undefined) {
      source = fallbackFullUrls.length > 0 ? { ...primary, fallbackFullUrls } : primary;
    } else if (fallbackFullUrls.length > 0) {
      source = {
        fullUrl: null,
        croppedUrl: null,
        fallbackFullUrls,
      };
    }

    if (source !== undefined) {
      imageSources.set(raw.id, source);
    }

    const archetypeName = archetypeById.get(raw.id);
    const archetypes = archetypeName !== undefined ? [archetypeName] : [];
    const banlist: CardBanlist = params.banlists.get(raw.id) ?? {
      tcg: 'unlimited',
      ocg: 'unlimited',
    };

    cards.push({
      id: raw.id,
      alias: raw.alias,
      ...(raw.setcodes.length > 0 ? { setcodes: raw.setcodes } : {}),
      ...(raw.monsterStats !== undefined ? { monsterStats: raw.monsterStats } : {}),
      name: raw.name,
      desc: raw.desc,
      typeFlags: raw.typeFlags,
      frameType: raw.frameType,
      isToken: raw.isToken,
      formatLegality: raw.formatLegality,
      attribute: raw.attribute,
      race: raw.race,
      level: raw.level,
      rank: raw.rank,
      linkRating: raw.linkRating,
      linkMarkers: raw.linkMarkers,
      pendulumScale: raw.pendulumScale,
      atk: raw.atk,
      def: raw.def,
      archetypes,
      banlist,
      image: resolveImageKeys(raw.id, source, params.availableImagePasscodes),
    });
  }

  return { cards, imageSources };
}
