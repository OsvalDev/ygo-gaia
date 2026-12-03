import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import {
  convertCardImages,
  processMissingImages,
  RateLimiter,
  type ProcessedCardImages,
} from './processor.js';

async function createSyntheticPng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 32, g: 64, b: 128 },
    },
  })
    .png()
    .toBuffer();
}

describe('WebP image processor', () => {
  it('converts full and cropped images into WebP small (~168px), large (~421px), and cropped', async () => {
    const fullPng = await createSyntheticPng(600, 875);
    const croppedPng = await createSyntheticPng(400, 400);

    const result = await convertCardImages(fullPng, croppedPng);

    expect(result.cropped).not.toBeNull();
    if (result.cropped === null) {
      throw new Error('Expected cropped WebP buffer');
    }

    const [smallMeta, largeMeta, croppedMeta] = await Promise.all([
      sharp(result.small).metadata(),
      sharp(result.large).metadata(),
      sharp(result.cropped).metadata(),
    ]);

    expect(smallMeta.format).toBe('webp');
    expect(smallMeta.width).toBe(168);
    expect(largeMeta.format).toBe('webp');
    expect(largeMeta.width).toBe(421);
    expect(croppedMeta.format).toBe('webp');
    expect(croppedMeta.width).toBe(400);
  });

  it('rejects rate limits >= 20 req/s', () => {
    expect(() => new RateLimiter(20)).toThrow();
    expect(() => new RateLimiter(15)).not.toThrow();
  });

  it('skips existing passcodes, never requests small URLs, and honors maxImages', async () => {
    const pngBuffer = await createSyntheticPng(500, 720);
    const requestedUrls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      requestedUrls.push(url);
      return Promise.resolve(new Response(new Uint8Array(pngBuffer), { status: 200 }));
    });

    const ready = new Map<number, ProcessedCardImages>();
    const imageSources = new Map([
      [
        1,
        {
          fullUrl: 'https://example.test/cards/1.jpg',
          croppedUrl: 'https://example.test/cropped/1.jpg',
        },
      ],
      [
        2,
        {
          fullUrl: 'https://example.test/cards/2.jpg',
          croppedUrl: 'https://example.test/cropped/2.jpg',
        },
      ],
      [
        3,
        {
          fullUrl: 'https://example.test/cards/3.jpg',
          croppedUrl: null,
        },
      ],
    ]);

    const summary = await processMissingImages({
      imageSources,
      existingIndex: { updatedAt: '2026-11-30T00:00:00Z', passcodes: [1] },
      maxImages: 1,
      maxPerSecond: 19,
      fetchImpl: fetchMock,
      onImageReady: (passcode, variants) => {
        ready.set(passcode, variants);
        return Promise.resolve();
      },
    });

    expect(summary.skippedCount).toBe(1);
    expect(summary.processedCount).toBe(1);
    expect(summary.updatedPasscodes).toEqual([1, 2]);
    expect(ready.has(2)).toBe(true);
    expect(ready.has(3)).toBe(false);
    expect(requestedUrls).toEqual([
      'https://example.test/cards/2.jpg',
      'https://example.test/cropped/2.jpg',
    ]);
    expect(requestedUrls.some((u) => u.includes('small'))).toBe(false);
  });

  it('falls back sequentially across ordered fallback templates on 404 and leaves cropped null', async () => {
    const pngBuffer = await createSyntheticPng(500, 720);
    const requestedUrls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      requestedUrls.push(url);
      if (url.endsWith('/en/10.webp') || url.endsWith('/jp/20.webp')) {
        return Promise.resolve(new Response(new Uint8Array(pngBuffer), { status: 200 }));
      }
      return Promise.resolve(new Response('Not found', { status: 404 }));
    });

    const ready = new Map<number, ProcessedCardImages>();
    const imageSources = new Map([
      [
        10,
        {
          fullUrl: 'https://primary.test/cards/10.jpg',
          croppedUrl: 'https://primary.test/cropped/10.jpg',
          fallbackFullUrls: [
            'https://fallback.test/en/10.webp',
            'https://fallback.test/jp/10.webp',
          ],
        },
      ],
      [
        20,
        {
          fullUrl: null,
          croppedUrl: null,
          fallbackFullUrls: [
            'https://fallback.test/en/20.webp',
            'https://fallback.test/jp/20.webp',
          ],
        },
      ],
      [
        30,
        {
          fullUrl: null,
          croppedUrl: null,
          fallbackFullUrls: [
            'https://fallback.test/en/30.webp',
            'https://fallback.test/jp/30.webp',
          ],
        },
      ],
    ]);

    const summary = await processMissingImages({
      imageSources,
      existingIndex: { updatedAt: '2026-12-03T00:00:00Z', passcodes: [] },
      maxPerSecond: 19,
      fetchImpl: fetchMock,
      onImageReady: (passcode, variants) => {
        ready.set(passcode, variants);
        return Promise.resolve();
      },
    });

    expect(summary.processedCount).toBe(2);
    expect(summary.updatedPasscodes).toEqual([10, 20]);
    expect(ready.get(10)?.cropped).toBeNull();
    expect(ready.get(20)?.cropped).toBeNull();
    expect(ready.has(30)).toBe(false);
    expect(requestedUrls).toEqual([
      'https://primary.test/cards/10.jpg',
      'https://fallback.test/en/10.webp',
      'https://fallback.test/en/20.webp',
      'https://fallback.test/jp/20.webp',
      'https://fallback.test/en/30.webp',
      'https://fallback.test/jp/30.webp',
    ]);
  });

  it('retries transient network errors (e.g. ECONNRESET) and skips persistently failing cards without aborting', async () => {
    const pngBuffer = await createSyntheticPng(500, 720);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let attemptsForCard1 = 0;

    const fetchMock = vi.fn<typeof fetch>().mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/1.webp')) {
        attemptsForCard1 += 1;
        if (attemptsForCard1 === 1) {
          return Promise.reject(new TypeError('terminated'));
        }
        return Promise.resolve(new Response(new Uint8Array(pngBuffer), { status: 200 }));
      }
      if (url.endsWith('/2.webp')) {
        return Promise.reject(new TypeError('terminated'));
      }
      if (url.endsWith('/3.webp')) {
        return Promise.resolve(new Response('corrupt-image-bytes', { status: 200 }));
      }
      return Promise.resolve(new Response(new Uint8Array(pngBuffer), { status: 200 }));
    });

    const ready = new Map<number, ProcessedCardImages>();
    const imageSources = new Map([
      [1, { fullUrl: null, croppedUrl: null, fallbackFullUrls: ['https://fallback.test/1.webp'] }],
      [2, { fullUrl: null, croppedUrl: null, fallbackFullUrls: ['https://fallback.test/2.webp'] }],
      [3, { fullUrl: null, croppedUrl: null, fallbackFullUrls: ['https://fallback.test/3.webp'] }],
      [4, { fullUrl: null, croppedUrl: null, fallbackFullUrls: ['https://fallback.test/4.webp'] }],
    ]);

    const summary = await processMissingImages({
      imageSources,
      existingIndex: { updatedAt: '2026-12-03T00:00:00Z', passcodes: [] },
      maxPerSecond: 19,
      fetchImpl: fetchMock,
      onImageReady: (passcode, variants) => {
        ready.set(passcode, variants);
        return Promise.resolve();
      },
    });

    expect(attemptsForCard1).toBe(2);
    expect(summary.processedCount).toBe(2);
    expect(summary.updatedPasscodes).toEqual([1, 4]);
    expect(ready.has(1)).toBe(true);
    expect(ready.has(2)).toBe(false);
    expect(ready.has(3)).toBe(false);
    expect(ready.has(4)).toBe(true);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
