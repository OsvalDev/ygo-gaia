import type { EngineAssetsManifest } from '@ygo-gaia/deck-core';
import { describe, expect, it, vi } from 'vitest';

import { EngineAssetLoader } from './assets.js';

const MANIFEST: EngineAssetsManifest = {
  cdbUrl: 'data/cards.test.cdb',
  scriptsCoreUrl: 'scripts/core.test.json',
  scriptsBaseUrl: 'scripts/test',
  scriptsSha256: 'abc',
};

describe('EngineAssetLoader', () => {
  it('fetches core scripts, cdb, and unique deck card scripts and mounts to Emscripten FS', async () => {
    const fetchMock: typeof fetch = (input) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('core.test.json')) {
        return Promise.resolve(
          new Response(JSON.stringify({ 'utility.lua': '-- util' }), { status: 200 }),
        );
      }
      if (url.endsWith('cards.test.cdb')) {
        return Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
      }
      if (url.endsWith('c89631139.lua')) {
        return Promise.resolve(new Response('-- bewd', { status: 200 }));
      }
      return Promise.resolve(new Response('', { status: 404 }));
    };

    const fetchSpy = vi.fn(fetchMock);
    const loader = new EngineAssetLoader({
      baseUrl: 'https://assets.example.test',
      fetchFn: fetchSpy,
      cacheStorage: null,
    });

    const assets = await loader.loadDeckAssets(MANIFEST, [89631139, 89631139, 999999]);
    expect(assets.coreScripts['utility.lua']).toBe('-- util');
    expect(assets.cdbBytes).toEqual(new Uint8Array([1, 2, 3]));
    expect(assets.cardScripts.get(89631139)).toBe('-- bewd');
    expect(assets.cardScripts.has(999999)).toBe(false);

    // Second fetch for same card hits in-memory cache
    const cached = await loader.fetchCardScript(MANIFEST, 89631139);
    expect(cached).toBe('-- bewd');
    expect(fetchSpy).toHaveBeenCalledTimes(4);

    const written = new Map<string, Uint8Array | string>();
    loader.mountToEmscriptenFs(
      {
        mkdirTree: () => undefined,
        writeFile: (path, data) => {
          written.set(path, data);
        },
      },
      assets,
    );
    expect(written.get('/scripts/utility.lua')).toBe('-- util');
    expect(written.get('/scripts/c89631139.lua')).toBe('-- bewd');
    expect(written.get('/cards.cdb')).toEqual(new Uint8Array([1, 2, 3]));
  });
});
