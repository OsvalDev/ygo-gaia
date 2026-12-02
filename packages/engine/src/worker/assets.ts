import type { EngineAssetsManifest } from '@ygo-gaia/deck-core';

export const ENGINE_CACHE_NAME = 'ygo-gaia-engine-v1';

export interface EmscriptenFsLike {
  mkdirTree(path: string): void;
  writeFile(path: string, data: Uint8Array | string): void;
}

export interface EngineAssetFetcherOptions {
  baseUrl?: string;
  fetchFn?: typeof fetch;
  cacheStorage?: CacheStorage | null;
}

export interface LoadedEngineAssets {
  coreScripts: Record<string, string>;
  cardScripts: Map<number, string>;
  cdbBytes: Uint8Array | null;
}

async function fetchWithCache(
  url: string,
  fetchFn: typeof fetch,
  cacheStorage: CacheStorage | null,
): Promise<Response | null> {
  if (cacheStorage !== null) {
    try {
      const cache = await cacheStorage.open(ENGINE_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached !== undefined && cached.ok) {
        return cached;
      }
      const res = await fetchFn(url);
      if (res.ok) {
        await cache.put(url, res.clone());
        return res;
      }
      return null;
    } catch {
      // Fall through to network fetch if Cache Storage is unavailable
    }
  }

  try {
    const res = await fetchFn(url);
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

function resolveAssetUrl(baseUrl: string, path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/')) {
    return path;
  }
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  return cleanBase ? `${cleanBase}/${path}` : `/${path}`;
}

export class EngineAssetLoader {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly cacheStorage: CacheStorage | null;
  private readonly memoryScripts = new Map<number, string>();

  constructor(options: EngineAssetFetcherOptions = {}) {
    this.baseUrl = options.baseUrl ?? '';
    this.fetchFn = options.fetchFn ?? fetch;
    this.cacheStorage =
      options.cacheStorage !== undefined
        ? options.cacheStorage
        : typeof caches !== 'undefined'
          ? caches
          : null;
  }

  async loadDeckAssets(
    manifest: EngineAssetsManifest | undefined,
    cardIds: ReadonlyArray<number>,
  ): Promise<LoadedEngineAssets> {
    const coreScripts: Record<string, string> = {};
    const cardScripts = new Map<number, string>();
    let cdbBytes: Uint8Array | null = null;

    if (!manifest) {
      return { coreScripts, cardScripts, cdbBytes };
    }

    const coreUrl = resolveAssetUrl(this.baseUrl, manifest.scriptsCoreUrl);
    const coreRes = await fetchWithCache(coreUrl, this.fetchFn, this.cacheStorage);
    if (coreRes !== null) {
      const parsed = (await coreRes.json()) as Record<string, string>;
      Object.assign(coreScripts, parsed);
    }

    const cdbUrl = resolveAssetUrl(this.baseUrl, manifest.cdbUrl);
    const cdbRes = await fetchWithCache(cdbUrl, this.fetchFn, this.cacheStorage);
    if (cdbRes !== null) {
      cdbBytes = new Uint8Array(await cdbRes.arrayBuffer());
    }

    const uniqueIds = Array.from(new Set(cardIds));
    await Promise.all(
      uniqueIds.map(async (cardId) => {
        const script = await this.fetchCardScript(manifest, cardId);
        if (script !== null) {
          cardScripts.set(cardId, script);
        }
      }),
    );

    return { coreScripts, cardScripts, cdbBytes };
  }

  async fetchCardScript(manifest: EngineAssetsManifest, cardId: number): Promise<string | null> {
    const cached = this.memoryScripts.get(cardId);
    if (cached !== undefined) {
      return cached;
    }

    const url = resolveAssetUrl(this.baseUrl, `${manifest.scriptsBaseUrl}/c${String(cardId)}.lua`);
    const res = await fetchWithCache(url, this.fetchFn, this.cacheStorage);
    if (res === null) {
      return null;
    }
    const text = await res.text();
    this.memoryScripts.set(cardId, text);
    return text;
  }

  mountToEmscriptenFs(fs: EmscriptenFsLike, assets: LoadedEngineAssets): void {
    fs.mkdirTree('/scripts');
    for (const [name, content] of Object.entries(assets.coreScripts)) {
      fs.writeFile(`/scripts/${name}`, content);
    }
    for (const [cardId, content] of assets.cardScripts.entries()) {
      fs.writeFile(`/scripts/c${String(cardId)}.lua`, content);
    }
    if (assets.cdbBytes !== null) {
      fs.writeFile('/cards.cdb', assets.cdbBytes);
    }
  }
}
