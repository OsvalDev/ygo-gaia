import type { ImagesIndex } from '@ygo-gaia/deck-core';
import sharp from 'sharp';

import type { ImageSourceUrls } from '../upstream/merger.js';

export interface ProcessedCardImages {
  small: Buffer;
  large: Buffer;
  cropped: Buffer | null;
}

export class RateLimiter {
  private readonly minIntervalMs: number;
  private nextAllowedAt = 0;

  constructor(maxPerSecond = 15) {
    if (maxPerSecond <= 0 || maxPerSecond >= 20) {
      throw new Error('RateLimiter maxPerSecond must be > 0 and strictly < 20');
    }
    this.minIntervalMs = Math.ceil(1000 / maxPerSecond);
  }

  async waitTurn(): Promise<void> {
    const now = Date.now();
    const waitMs = Math.max(0, this.nextAllowedAt - now);
    this.nextAllowedAt = Math.max(now, this.nextAllowedAt) + this.minIntervalMs;
    if (waitMs > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, waitMs);
      });
    }
  }
}

export async function convertCardImages(
  fullBuffer: Buffer,
  croppedBuffer: Buffer | null,
): Promise<ProcessedCardImages> {
  const [large, small, cropped] = await Promise.all([
    sharp(fullBuffer)
      .resize({ width: 421, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer(),
    sharp(fullBuffer)
      .resize({ width: 168, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer(),
    croppedBuffer !== null
      ? sharp(croppedBuffer).webp({ quality: 82 }).toBuffer()
      : Promise.resolve(null),
  ]);

  return { small, large, cropped };
}

async function fetchBinaryWithRetry(
  url: string,
  limiter: RateLimiter,
  fetchImpl: typeof fetch,
  maxAttempts = 3,
  requestTimeoutMs = 15_000,
): Promise<Buffer | null> {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    await limiter.waitTurn();
    try {
      const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
      if (response.ok) {
        const arrayBuf = await response.arrayBuffer();
        return Buffer.from(arrayBuf);
      }
      if (response.status === 404) {
        return null;
      }
      const isRetryableStatus = response.status === 429 || response.status >= 500;
      if (isRetryableStatus && attempt < maxAttempts) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 250 * 2 ** (attempt - 1));
        });
        continue;
      }
      console.warn(`[card-data] Image fetch failed (${String(response.status)}) for ${url}`);
      return null;
    } catch (error) {
      if (attempt < maxAttempts) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 250 * 2 ** (attempt - 1));
        });
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[card-data] Image fetch error for ${url}: ${message}`);
      return null;
    }
  }
  return null;
}

export interface ProcessMissingImagesOptions {
  imageSources: ReadonlyMap<number, ImageSourceUrls>;
  existingIndex: ImagesIndex;
  maxImages?: number;
  maxPerSecond?: number;
  fetchImpl?: typeof fetch;
  onImageReady: (passcode: number, variants: ProcessedCardImages) => Promise<void>;
}

export interface ProcessImagesSummary {
  processedCount: number;
  skippedCount: number;
  updatedPasscodes: number[];
}

export async function processMissingImages(
  options: ProcessMissingImagesOptions,
): Promise<ProcessImagesSummary> {
  const existingSet = new Set(options.existingIndex.passcodes);
  const limiter = new RateLimiter(options.maxPerSecond ?? 15);
  const fetchImpl = options.fetchImpl ?? fetch;

  const missingEntries: Array<[number, ImageSourceUrls]> = [];
  let skippedCount = 0;

  for (const [passcode, urls] of options.imageSources.entries()) {
    if (existingSet.has(passcode)) {
      skippedCount += 1;
      continue;
    }
    missingEntries.push([passcode, urls]);
  }

  const limit =
    options.maxImages !== undefined && options.maxImages >= 0
      ? Math.min(options.maxImages, missingEntries.length)
      : missingEntries.length;

  const updatedPasscodes = new Set(options.existingIndex.passcodes);
  let processedCount = 0;

  for (let i = 0; i < limit; i += 1) {
    const entry = missingEntries[i];
    if (entry === undefined) {
      continue;
    }
    const [passcode, urls] = entry;

    let fullBuffer =
      urls.fullUrl !== null ? await fetchBinaryWithRetry(urls.fullUrl, limiter, fetchImpl) : null;
    const usedPrimary = fullBuffer !== null;

    if (fullBuffer === null && urls.fallbackFullUrls !== undefined) {
      for (const fallbackUrl of urls.fallbackFullUrls) {
        fullBuffer = await fetchBinaryWithRetry(fallbackUrl, limiter, fetchImpl);
        if (fullBuffer !== null) {
          break;
        }
      }
    }

    if (fullBuffer === null) {
      continue;
    }
    const croppedBuffer =
      usedPrimary && urls.croppedUrl !== null
        ? await fetchBinaryWithRetry(urls.croppedUrl, limiter, fetchImpl)
        : null;

    let variants: ProcessedCardImages;
    try {
      variants = await convertCardImages(fullBuffer, croppedBuffer);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[card-data] Image decode failed for passcode ${String(passcode)}: ${message}`);
      continue;
    }
    await options.onImageReady(passcode, variants);
    updatedPasscodes.add(passcode);
    processedCount += 1;
  }

  return {
    processedCount,
    skippedCount,
    updatedPasscodes: Array.from(updatedPasscodes).sort((a, b) => a - b),
  };
}
