import type { CardManifest, ImagesIndex } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import type { ProcessedCardImages } from '../images/processor.js';

import {
  CACHE_IMMUTABLE,
  CACHE_MANIFEST,
  CACHE_NO_CACHE,
  publishToR2,
  type PutObjectParams,
  type R2Storage,
} from './r2.js';

const SAMPLE_MANIFEST: CardManifest = {
  version: '2026-11-30-deadbeef',
  generatedAt: '2026-11-30T04:00:00.000Z',
  cardCount: 50,
  sha256: 'deadbeef12345678',
  cardsUrl: 'data/cards.2026-11-30-deadbeef.json',
  imagesBaseUrl: 'images',
  upstream: {
    babelCdbSha: 'babel123',
    lfListsSha: 'lflist456',
  },
};

function createMockStorage(
  existingManifest: CardManifest | null,
  existingKeys?: ReadonlySet<string>,
): {
  storage: R2Storage;
  puts: PutObjectParams[];
} {
  const puts: PutObjectParams[] = [];
  const presentKeys = new Set<string>(
    existingKeys ??
      (existingManifest !== null
        ? [
            existingManifest.cardsUrl,
            ...(existingManifest.engine !== undefined
              ? [existingManifest.engine.cdbUrl, existingManifest.engine.scriptsCoreUrl]
              : []),
          ]
        : []),
  );

  const storage: R2Storage = {
    getJson<T>(key: string): Promise<T | null> {
      if (key === 'manifest.json') {
        return Promise.resolve(existingManifest as T | null);
      }
      return Promise.resolve(null);
    },
    objectExists(key: string): Promise<boolean> {
      return Promise.resolve(presentKeys.has(key));
    },
    putObject(params: PutObjectParams): Promise<void> {
      puts.push(params);
      presentKeys.add(params.key);
      return Promise.resolve();
    },
  };
  return { storage, puts };
}

function getPublishedManifest(puts: ReadonlyArray<PutObjectParams>): CardManifest {
  const manifestPut = puts.find((p) => p.key === 'manifest.json');
  expect(manifestPut).toBeDefined();
  return JSON.parse(String(manifestPut?.body)) as CardManifest;
}

describe('Atomic R2 publisher', () => {
  it('skips uploads when sha256 matches live manifest and there are no new images', async () => {
    const { storage, puts } = createMockStorage(SAMPLE_MANIFEST);

    const result = await publishToR2(storage, {
      manifest: SAMPLE_MANIFEST,
      serializedPayload: '{}',
      imagesIndex: { updatedAt: '2026-11-30T04:00:00.000Z', passcodes: [] },
      newImages: new Map(),
    });

    expect(result.skipped).toBe(true);
    expect(puts).toHaveLength(0);
  });

  it('uploads images, images-index.json, cards.json, and manifest.json strictly last with expected Cache-Control', async () => {
    const { storage, puts } = createMockStorage(null);
    const newImages = new Map<number, ProcessedCardImages>([
      [
        89631139,
        {
          small: Buffer.from('small'),
          large: Buffer.from('large'),
          cropped: Buffer.from('cropped'),
        },
      ],
    ]);
    const imagesIndex: ImagesIndex = {
      updatedAt: '2026-11-30T04:00:00.000Z',
      passcodes: [89631139],
    };

    const result = await publishToR2(storage, {
      manifest: SAMPLE_MANIFEST,
      serializedPayload: '{"cards":[]}',
      imagesIndex,
      newImages,
    });

    expect(result.skipped).toBe(false);
    expect(result.uploadedImages).toBe(1);
    expect(puts.map((p) => p.key)).toEqual([
      'images/small/89631139.webp',
      'images/large/89631139.webp',
      'images/cropped/89631139.webp',
      'images-index.json',
      'data/cards.2026-11-30-deadbeef.json',
      'manifest.json',
    ]);
    expect(puts[0]?.cacheControl).toBe(CACHE_IMMUTABLE);
    expect(puts[3]?.cacheControl).toBe(CACHE_NO_CACHE);
    expect(puts[4]?.cacheControl).toBe(CACHE_IMMUTABLE);
    expect(puts[5]?.cacheControl).toBe(CACHE_MANIFEST);
  });

  it('uploads engine CDB, core scripts bundle, and per-card Lua scripts before manifest.json', async () => {
    const { storage, puts } = createMockStorage(null);
    const engineManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts789',
      },
      engine: {
        cdbUrl: 'data/cards.2026-11-30-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.2026-11-30-deadbeef.json',
        scriptsBaseUrl: 'scripts/2026-11-30-deadbeef',
        scriptsSha256: 'abc123',
      },
    };

    const result = await publishToR2(storage, {
      manifest: engineManifest,
      serializedPayload: '{"cards":[]}',
      imagesIndex: { updatedAt: '2026-11-30T04:00:00.000Z', passcodes: [] },
      newImages: new Map(),
      engineAssets: {
        cdbBuffer: Buffer.from('SQLite format 3'),
        serializedCoreScripts: '{"constant.lua":"-- ok"}',
        cardScripts: new Map([[89631139, '-- Blue-Eyes White Dragon']]),
      },
    });

    expect(result.skipped).toBe(false);
    expect(puts.map((p) => p.key)).toEqual([
      'data/cards.2026-11-30-deadbeef.json',
      'data/cards.2026-11-30-deadbeef.cdb',
      'scripts/core.2026-11-30-deadbeef.json',
      'scripts/2026-11-30-deadbeef/c89631139.lua',
      'manifest.json',
    ]);
    expect(puts[1]?.cacheControl).toBe(CACHE_IMMUTABLE);
    expect(puts[2]?.cacheControl).toBe(CACHE_IMMUTABLE);
    expect(puts[3]?.cacheControl).toBe(CACHE_IMMUTABLE);
    expect(puts[4]?.cacheControl).toBe(CACHE_MANIFEST);
  });

  it('publishes engine assets when catalog sha256 matches live manifest but engine changed', async () => {
    const { storage, puts } = createMockStorage(SAMPLE_MANIFEST);
    const engineManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts789',
      },
      engine: {
        cdbUrl: 'data/cards.2026-11-30-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts789.json',
        scriptsBaseUrl: 'scripts/scripts789',
        scriptsSha256: 'abc123',
      },
    };

    const result = await publishToR2(storage, {
      manifest: engineManifest,
      serializedPayload: '{"cards":[]}',
      imagesIndex: { updatedAt: '2026-11-30T04:00:00.000Z', passcodes: [] },
      newImages: new Map(),
      engineAssets: {
        cdbBuffer: Buffer.from('SQLite format 3'),
        serializedCoreScripts: '{"constant.lua":"-- ok"}',
        cardScripts: new Map([[89631139, '-- Blue-Eyes White Dragon']]),
      },
    });

    expect(result.skipped).toBe(false);
    expect(puts.map((p) => p.key)).toEqual([
      'data/cards.2026-11-30-deadbeef.cdb',
      'scripts/core.scripts789.json',
      'scripts/scripts789/c89631139.lua',
      'manifest.json',
    ]);
  });

  it('preserves existing verified cardsUrl and cdbUrl when only engine scripts change on a later day', async () => {
    const existingManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      version: '2026-12-13-deadbeef',
      generatedAt: '2026-12-13T04:00:00.000Z',
      cardsUrl: 'data/cards.2026-12-13-deadbeef.json',
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts-old',
      },
      engine: {
        cdbUrl: 'data/cards.2026-12-13-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts-old.json',
        scriptsBaseUrl: 'scripts/scripts-old',
        scriptsSha256: 'sha-old',
      },
    };
    const { storage, puts } = createMockStorage(existingManifest);

    const nextDayManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      version: '2026-12-22-deadbeef',
      generatedAt: '2026-12-22T04:00:00.000Z',
      cardsUrl: 'data/cards.2026-12-22-deadbeef.json',
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts-new',
      },
      engine: {
        cdbUrl: 'data/cards.2026-12-22-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts-new.json',
        scriptsBaseUrl: 'scripts/scripts-new',
        scriptsSha256: 'sha-new',
      },
    };

    const result = await publishToR2(storage, {
      manifest: nextDayManifest,
      serializedPayload: '{"cards":[]}',
      imagesIndex: { updatedAt: '2026-12-22T04:00:00.000Z', passcodes: [] },
      newImages: new Map(),
      engineAssets: {
        cdbBuffer: Buffer.from('SQLite format 3'),
        serializedCoreScripts: '{"constant.lua":"-- new"}',
        cardScripts: new Map([[89631139, '-- Blue-Eyes White Dragon']]),
      },
    });

    expect(result.skipped).toBe(false);
    expect(puts.map((p) => p.key)).toEqual([
      'scripts/core.scripts-new.json',
      'scripts/scripts-new/c89631139.lua',
      'manifest.json',
    ]);

    const published = getPublishedManifest(puts);
    expect(published.cardsUrl).toBe('data/cards.2026-12-13-deadbeef.json');
    expect(published.engine?.cdbUrl).toBe('data/cards.2026-12-13-deadbeef.cdb');
    expect(published.engine?.scriptsCoreUrl).toBe('scripts/core.scripts-new.json');
    expect(published.engine?.scriptsBaseUrl).toBe('scripts/scripts-new');
  });

  it('preserves existing verified cardsUrl and cdbUrl when only new images are uploaded on a later day', async () => {
    const existingManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      version: '2026-12-13-deadbeef',
      generatedAt: '2026-12-13T04:00:00.000Z',
      cardsUrl: 'data/cards.2026-12-13-deadbeef.json',
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts-same',
      },
      engine: {
        cdbUrl: 'data/cards.2026-12-13-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts-same.json',
        scriptsBaseUrl: 'scripts/scripts-same',
        scriptsSha256: 'sha-same',
      },
    };
    const { storage, puts } = createMockStorage(existingManifest);

    const nextDayManifest: CardManifest = {
      ...existingManifest,
      version: '2026-12-22-deadbeef',
      generatedAt: '2026-12-22T04:00:00.000Z',
      cardsUrl: 'data/cards.2026-12-22-deadbeef.json',
      engine: {
        cdbUrl: 'data/cards.2026-12-22-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts-same.json',
        scriptsBaseUrl: 'scripts/scripts-same',
        scriptsSha256: 'sha-same',
      },
    };

    const result = await publishToR2(storage, {
      manifest: nextDayManifest,
      serializedPayload: '{"cards":[]}',
      imagesIndex: { updatedAt: '2026-12-22T04:00:00.000Z', passcodes: [89631139] },
      newImages: new Map([
        [
          89631139,
          {
            small: Buffer.from('small'),
            large: Buffer.from('large'),
            cropped: null,
          },
        ],
      ]),
      engineAssets: {
        cdbBuffer: Buffer.from('SQLite format 3'),
        serializedCoreScripts: '{"constant.lua":"-- same"}',
        cardScripts: new Map([[89631139, '-- Blue-Eyes White Dragon']]),
      },
    });

    expect(result.skipped).toBe(false);
    expect(puts.map((p) => p.key)).toEqual([
      'images/small/89631139.webp',
      'images/large/89631139.webp',
      'images-index.json',
      'manifest.json',
    ]);

    const published = getPublishedManifest(puts);
    expect(published.cardsUrl).toBe('data/cards.2026-12-13-deadbeef.json');
    expect(published.engine?.cdbUrl).toBe('data/cards.2026-12-13-deadbeef.cdb');
  });

  it('self-heals when existing manifest references a missing cardsUrl object in R2', async () => {
    const brokenManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      version: '2026-12-22-deadbeef',
      generatedAt: '2026-12-22T04:00:00.000Z',
      cardsUrl: 'data/cards.2026-12-22-deadbeef.json',
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts-same',
      },
      engine: {
        cdbUrl: 'data/cards.2026-12-22-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts-same.json',
        scriptsBaseUrl: 'scripts/scripts-same',
        scriptsSha256: 'sha-same',
      },
    };
    const { storage, puts } = createMockStorage(
      brokenManifest,
      new Set(['data/cards.2026-12-22-deadbeef.cdb', 'scripts/core.scripts-same.json']),
    );

    const result = await publishToR2(storage, {
      manifest: brokenManifest,
      serializedPayload: '{"cards":[]}',
      imagesIndex: { updatedAt: '2026-12-22T04:00:00.000Z', passcodes: [] },
      newImages: new Map(),
      engineAssets: {
        cdbBuffer: Buffer.from('SQLite format 3'),
        serializedCoreScripts: '{"constant.lua":"-- same"}',
        cardScripts: new Map([[89631139, '-- Blue-Eyes White Dragon']]),
      },
    });

    expect(result.skipped).toBe(false);
    expect(puts.map((p) => p.key)).toEqual([
      'data/cards.2026-12-22-deadbeef.json',
      'manifest.json',
    ]);
    const published = getPublishedManifest(puts);
    expect(published.cardsUrl).toBe('data/cards.2026-12-22-deadbeef.json');
    expect(published.engine?.cdbUrl).toBe('data/cards.2026-12-22-deadbeef.cdb');
  });

  it('self-heals when existing manifest references a missing cdbUrl object in R2', async () => {
    const brokenManifest: CardManifest = {
      ...SAMPLE_MANIFEST,
      version: '2026-12-22-deadbeef',
      generatedAt: '2026-12-22T04:00:00.000Z',
      cardsUrl: 'data/cards.2026-12-13-deadbeef.json',
      upstream: {
        ...SAMPLE_MANIFEST.upstream,
        cardScriptsSha: 'scripts-same',
      },
      engine: {
        cdbUrl: 'data/cards.2026-12-22-deadbeef.cdb',
        scriptsCoreUrl: 'scripts/core.scripts-same.json',
        scriptsBaseUrl: 'scripts/scripts-same',
        scriptsSha256: 'sha-same',
      },
    };
    const { storage, puts } = createMockStorage(
      brokenManifest,
      new Set(['data/cards.2026-12-13-deadbeef.json', 'scripts/core.scripts-same.json']),
    );

    const nextManifest: CardManifest = {
      ...brokenManifest,
      cardsUrl: 'data/cards.2026-12-22-deadbeef.json',
    };

    const result = await publishToR2(storage, {
      manifest: nextManifest,
      serializedPayload: '{"cards":[]}',
      imagesIndex: { updatedAt: '2026-12-22T04:00:00.000Z', passcodes: [] },
      newImages: new Map(),
      engineAssets: {
        cdbBuffer: Buffer.from('SQLite format 3'),
        serializedCoreScripts: '{"constant.lua":"-- same"}',
        cardScripts: new Map([[89631139, '-- Blue-Eyes White Dragon']]),
      },
    });

    expect(result.skipped).toBe(false);
    expect(puts.map((p) => p.key)).toEqual(['data/cards.2026-12-22-deadbeef.cdb', 'manifest.json']);
    const published = getPublishedManifest(puts);
    expect(published.cardsUrl).toBe('data/cards.2026-12-13-deadbeef.json');
    expect(published.engine?.cdbUrl).toBe('data/cards.2026-12-22-deadbeef.cdb');
  });
});
