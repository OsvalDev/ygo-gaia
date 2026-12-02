import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { CardManifest, ImagesIndex } from '@ygo-gaia/deck-core';

import type { ProcessedCardImages } from '../images/processor.js';

export const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable';
export const CACHE_MANIFEST = 'public, max-age=60, must-revalidate';
export const CACHE_NO_CACHE = 'no-cache';

export interface PutObjectParams {
  key: string;
  body: Buffer | string;
  contentType: string;
  cacheControl: string;
}

export interface R2Storage {
  getJson<T>(key: string): Promise<T | null>;
  putObject(params: PutObjectParams): Promise<void>;
}

export interface R2Config {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function createS3R2Storage(config: R2Config): R2Storage {
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return {
    async getJson<T>(key: string): Promise<T | null> {
      try {
        const response = await client.send(
          new GetObjectCommand({
            Bucket: config.bucket,
            Key: key,
          }),
        );
        if (response.Body === undefined) {
          return null;
        }
        const text = await response.Body.transformToString();
        return JSON.parse(text) as T;
      } catch (error) {
        const name = error instanceof Error ? error.name : '';
        if (name === 'NoSuchKey' || name === 'NotFound') {
          return null;
        }
        throw error;
      }
    },

    async putObject(params: PutObjectParams): Promise<void> {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: params.key,
          Body: params.body,
          ContentType: params.contentType,
          CacheControl: params.cacheControl,
        }),
      );
    },
  };
}

export interface EnginePublishAssets {
  cdbBuffer?: Buffer;
  serializedCoreScripts: string;
  cardScripts: ReadonlyMap<number, string>;
}

export interface PublishToR2Input {
  manifest: CardManifest;
  serializedPayload: string;
  imagesIndex: ImagesIndex;
  newImages: ReadonlyMap<number, ProcessedCardImages>;
  engineAssets?: EnginePublishAssets;
}

export interface PublishToR2Result {
  skipped: boolean;
  uploadedImages: number;
  manifestKey: string;
}

async function runWithConcurrency<T>(
  items: ReadonlyArray<T>,
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let index = 0;
  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (index < items.length) {
        const current = items[index];
        index += 1;
        if (current !== undefined) {
          await worker(current);
        }
      }
    }),
  );
}

export async function publishToR2(
  storage: R2Storage,
  input: PublishToR2Input,
): Promise<PublishToR2Result> {
  const existingManifest = await storage.getJson<CardManifest>('manifest.json');
  const hasNewImages = input.newImages.size > 0;
  const catalogChanged = existingManifest?.sha256 !== input.manifest.sha256;

  const engine = input.manifest.engine;
  const existingEngine = existingManifest?.engine;
  const engineChanged =
    input.engineAssets !== undefined &&
    engine !== undefined &&
    (existingEngine?.scriptsSha256 !== engine.scriptsSha256 ||
      existingEngine.scriptsBaseUrl !== engine.scriptsBaseUrl ||
      existingManifest?.upstream.cardScriptsSha !== input.manifest.upstream.cardScriptsSha);

  if (!catalogChanged && !hasNewImages && !engineChanged) {
    return {
      skipped: true,
      uploadedImages: 0,
      manifestKey: 'manifest.json',
    };
  }

  for (const [passcode, variants] of input.newImages.entries()) {
    await storage.putObject({
      key: `images/small/${String(passcode)}.webp`,
      body: variants.small,
      contentType: 'image/webp',
      cacheControl: CACHE_IMMUTABLE,
    });
    await storage.putObject({
      key: `images/large/${String(passcode)}.webp`,
      body: variants.large,
      contentType: 'image/webp',
      cacheControl: CACHE_IMMUTABLE,
    });
    if (variants.cropped !== null) {
      await storage.putObject({
        key: `images/cropped/${String(passcode)}.webp`,
        body: variants.cropped,
        contentType: 'image/webp',
        cacheControl: CACHE_IMMUTABLE,
      });
    }
  }

  if (hasNewImages) {
    await storage.putObject({
      key: 'images-index.json',
      body: JSON.stringify(input.imagesIndex),
      contentType: 'application/json',
      cacheControl: CACHE_NO_CACHE,
    });
  }

  if (catalogChanged) {
    await storage.putObject({
      key: input.manifest.cardsUrl,
      body: input.serializedPayload,
      contentType: 'application/json',
      cacheControl: CACHE_IMMUTABLE,
    });
  }

  if (input.engineAssets !== undefined && engine !== undefined) {
    if ((catalogChanged || engineChanged) && input.engineAssets.cdbBuffer !== undefined) {
      await storage.putObject({
        key: engine.cdbUrl,
        body: input.engineAssets.cdbBuffer,
        contentType: 'application/x-sqlite3',
        cacheControl: CACHE_IMMUTABLE,
      });
    }

    if (engineChanged) {
      await storage.putObject({
        key: engine.scriptsCoreUrl,
        body: input.engineAssets.serializedCoreScripts,
        contentType: 'application/json',
        cacheControl: CACHE_IMMUTABLE,
      });
      const scriptEntries = Array.from(input.engineAssets.cardScripts.entries());
      await runWithConcurrency(scriptEntries, 40, async ([cardId, luaSource]) => {
        await storage.putObject({
          key: `${engine.scriptsBaseUrl}/c${String(cardId)}.lua`,
          body: luaSource,
          contentType: 'text/plain; charset=utf-8',
          cacheControl: CACHE_IMMUTABLE,
        });
      });
    }
  }

  // Always publish manifest.json strictly last so clients never observe partial state.
  await storage.putObject({
    key: 'manifest.json',
    body: JSON.stringify(input.manifest),
    contentType: 'application/json',
    cacheControl: CACHE_MANIFEST,
  });

  return {
    skipped: false,
    uploadedImages: input.newImages.size,
    manifestKey: 'manifest.json',
  };
}
