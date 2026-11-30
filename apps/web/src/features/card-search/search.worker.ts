import type MiniSearch from 'minisearch';

import { createSearchIndex, querySearchIndex, type SearchIndexDoc } from './searchEngine.js';

export type SearchWorkerRequest =
  { type: 'init'; cards: SearchIndexDoc[] } | { type: 'search'; requestId: number; query: string };

export type SearchWorkerResponse =
  | { type: 'ready'; count: number; durationMs: number }
  | { type: 'results'; requestId: number; ids: number[]; durationMs: number };

let index: MiniSearch<SearchIndexDoc> | null = null;

self.onmessage = (event: MessageEvent<SearchWorkerRequest>) => {
  const message = event.data;
  if (message.type === 'init') {
    const start = performance.now();
    index = createSearchIndex(message.cards);
    const durationMs = performance.now() - start;
    const response: SearchWorkerResponse = {
      type: 'ready',
      count: message.cards.length,
      durationMs,
    };
    self.postMessage(response);
    return;
  }

  const start = performance.now();
  const ids = index !== null ? querySearchIndex(index, message.query) : [];
  const durationMs = performance.now() - start;
  const response: SearchWorkerResponse = {
    type: 'results',
    requestId: message.requestId,
    ids,
    durationMs,
  };
  self.postMessage(response);
};
