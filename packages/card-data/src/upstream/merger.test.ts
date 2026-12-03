import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { parseLfList, resolveBanlistForCards } from '../banlist/parser.js';
import { normalizeRawCard, type RawCdbRow } from '../cdb/decode.js';

import { fetchYgoProDeckCatalog, selectOfficialCdbFiles } from './fetch.js';
import {
  DEFAULT_FALLBACK_IMAGE_TEMPLATES,
  mergeCardMetadata,
  parseFallbackImageTemplates,
  type YgoProDeckCardEntry,
} from './merger.js';

const FIXTURES_DIR = resolve(import.meta.dirname, '../../fixtures');
const RAW_CARDS = JSON.parse(
  readFileSync(resolve(FIXTURES_DIR, 'raw-cards.json'), 'utf8'),
) as RawCdbRow[];
const YGOPRO_FIXTURE = JSON.parse(
  readFileSync(resolve(FIXTURES_DIR, 'ygoprodeck.json'), 'utf8'),
) as { data: YgoProDeckCardEntry[] };
const TCG_LFLIST = readFileSync(resolve(FIXTURES_DIR, '0TCG.lflist.conf'), 'utf8');
const OCG_LFLIST = readFileSync(resolve(FIXTURES_DIR, '1OCG.lflist.conf'), 'utf8');

describe('Upstream merger and fetcher', () => {
  it('merges archetypes and image keys while preserving OCG/prerelease cards absent from YGOPRODeck', () => {
    const cdbCards = RAW_CARDS.map(normalizeRawCard).filter(
      (c): c is NonNullable<typeof c> => c !== null,
    );
    const banlists = resolveBanlistForCards(
      cdbCards,
      parseLfList(TCG_LFLIST),
      parseLfList(OCG_LFLIST),
    );
    const availableImagePasscodes = new Set([89631139, 46986414, 46986415]);

    const { cards, imageSources } = mergeCardMetadata({
      cdbCards,
      banlists,
      ygoProDeckCards: YGOPRO_FIXTURE.data,
      availableImagePasscodes,
    });

    const blueEyes = cards.find((c) => c.id === 89631139);
    expect(blueEyes?.archetypes).toEqual(['Blue-Eyes']);
    expect(blueEyes?.image).toEqual({
      small: 'images/small/89631139.webp',
      large: 'images/large/89631139.webp',
      cropped: 'images/cropped/89631139.webp',
    });

    // Alt art inherits archetype and image from parent card_images array
    const darkMagicianAlt = cards.find((c) => c.id === 46986415);
    expect(darkMagicianAlt?.archetypes).toEqual(['Dark Magician']);
    expect(darkMagicianAlt?.banlist).toEqual({ tcg: 'semi-limited', ocg: 'limited' });
    expect(imageSources.get(46986415)?.fullUrl).toContain('46986415.jpg');

    // OCG-only and prerelease cards missing from YGOPRODeck still emit with null image keys
    const ocgOnly = cards.find((c) => c.id === 99000001);
    const prerelease = cards.find((c) => c.id === 99000003);
    expect(ocgOnly?.formatLegality).toBe('ocg');
    expect(ocgOnly?.image).toEqual({ small: null, large: null, cropped: null });
    expect(prerelease?.formatLegality).toBe('prerelease');
    expect(prerelease?.image).toEqual({ small: null, large: null, cropped: null });
  });

  it('fetches YGOPRODeck catalog via injectable fetch and rejects error responses', async () => {
    const okFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(YGOPRO_FIXTURE), { status: 200 }));
    const entries = await fetchYgoProDeckCatalog(okFetch);
    expect(entries.length).toBeGreaterThan(0);

    const failFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('error', { status: 503 }));
    await expect(fetchYgoProDeckCatalog(failFetch)).rejects.toThrow('503');
  });

  it('selects only official TCG/OCG/prerelease .cdb files and excludes Rush/Skill/unofficial/goat', () => {
    const selected = selectOfficialCdbFiles([
      'README.md',
      'cards-rush.cdb',
      'cards-skills.cdb',
      'cards-skills-unofficial.cdb',
      'cards-unofficial.cdb',
      'goat-entries.cdb',
      'prerelease-cards-rush.cdb',
      'prerelease-imph.cdb',
      'release-dbgv.cdb',
      'release-betb.cdb',
      'cards.cdb',
    ]);

    expect(selected).toEqual([
      'cards.cdb',
      'release-betb.cdb',
      'release-dbgv.cdb',
      'prerelease-imph.cdb',
    ]);
  });

  it('parses ordered fallback image templates and rejects templates missing {id}', () => {
    expect(parseFallbackImageTemplates(undefined)).toEqual([]);
    expect(parseFallbackImageTemplates('   ')).toEqual([]);
    expect(
      parseFallbackImageTemplates(
        ' https://cdn.233.momobako.com/ygoimg/en/{id}.webp , https://cdn.233.momobako.com/ygoimg/jp/{id}.webp ',
      ),
    ).toEqual(DEFAULT_FALLBACK_IMAGE_TEMPLATES);
    expect(() => parseFallbackImageTemplates('https://example.test/no-placeholder.webp')).toThrow(
      '{id}',
    );
  });

  it('populates fallback URLs for BabelCDB cards absent from YGOPRODeck and emits small/large with cropped: null', () => {
    const cdbCards = RAW_CARDS.map(normalizeRawCard).filter(
      (c): c is NonNullable<typeof c> => c !== null,
    );
    const banlists = resolveBanlistForCards(
      cdbCards,
      parseLfList(TCG_LFLIST),
      parseLfList(OCG_LFLIST),
    );
    const availableImagePasscodes = new Set([99000001, 73915052]);

    const { cards, imageSources } = mergeCardMetadata({
      cdbCards,
      banlists,
      ygoProDeckCards: YGOPRO_FIXTURE.data,
      availableImagePasscodes,
      fallbackImageTemplates: DEFAULT_FALLBACK_IMAGE_TEMPLATES,
    });

    expect(imageSources.get(99000001)).toEqual({
      fullUrl: null,
      croppedUrl: null,
      fallbackFullUrls: [
        'https://cdn.233.momobako.com/ygoimg/en/99000001.webp',
        'https://cdn.233.momobako.com/ygoimg/jp/99000001.webp',
      ],
    });

    const ocgOnly = cards.find((c) => c.id === 99000001);
    expect(ocgOnly?.image).toEqual({
      small: 'images/small/99000001.webp',
      large: 'images/large/99000001.webp',
      cropped: null,
    });

    const token = cards.find((c) => c.id === 73915052);
    expect(token?.image).toEqual({
      small: 'images/small/73915052.webp',
      large: 'images/large/73915052.webp',
      cropped: null,
    });

    // Primary cards also carry fallbackFullUrls in case YGOPRODeck returns 404
    expect(imageSources.get(89631139)?.fallbackFullUrls).toEqual([
      'https://cdn.233.momobako.com/ygoimg/en/89631139.webp',
      'https://cdn.233.momobako.com/ygoimg/jp/89631139.webp',
    ]);
  });
});
