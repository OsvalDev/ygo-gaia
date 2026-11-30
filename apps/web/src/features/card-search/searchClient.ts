import type MiniSearch from 'minisearch';

import type { SearchWorkerRequest, SearchWorkerResponse } from './search.worker.js';
import { createSearchIndex, querySearchIndex, type SearchIndexDoc } from './searchEngine.js';

export interface SearchClient {
  init(cards: ReadonlyArray<SearchIndexDoc>): void;
  search(query: string): void;
  dispose(): void;
}

export function createSearchClient(options: {
  onResults: (ids: number[] | null, durationMs: number) => void;
  onReady?: (count: number, durationMs: number) => void;
}): SearchClient {
  let latestRequestId = 0;
  let fallbackIndex: MiniSearch<SearchIndexDoc> | null = null;
  let worker: Worker | null = null;

  if (typeof Worker !== 'undefined') {
    worker = new Worker(new URL('./search.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<SearchWorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'ready') {
        options.onReady?.(msg.count, msg.durationMs);
        return;
      }
      if (msg.requestId !== latestRequestId) {
        return;
      }
      options.onResults(msg.ids, msg.durationMs);
    };
  }

  return {
    init(cards: ReadonlyArray<SearchIndexDoc>) {
      const docs = cards.map((card) => ({
        id: card.id,
        name: card.name,
        desc: card.desc,
      }));
      if (worker !== null) {
        const payload: SearchWorkerRequest = { type: 'init', cards: docs };
        worker.postMessage(payload);
        return;
      }
      const start = performance.now();
      fallbackIndex = createSearchIndex(docs);
      options.onReady?.(docs.length, performance.now() - start);
    },

    search(query: string) {
      latestRequestId += 1;
      const trimmed = query.trim();
      if (trimmed.length === 0) {
        options.onResults(null, 0);
        return;
      }
      if (worker !== null) {
        const payload: SearchWorkerRequest = {
          type: 'search',
          requestId: latestRequestId,
          query: trimmed,
        };
        worker.postMessage(payload);
        return;
      }
      const start = performance.now();
      const ids = fallbackIndex !== null ? querySearchIndex(fallbackIndex, trimmed) : [];
      options.onResults(ids, performance.now() - start);
    },

    dispose() {
      if (worker !== null) {
        worker.terminate();
        worker = null;
      }
      fallbackIndex = null;
    },
  };
}
