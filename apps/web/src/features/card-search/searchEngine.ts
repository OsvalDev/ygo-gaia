import type { Card } from '@ygo-gaia/deck-core';
import MiniSearch from 'minisearch';

export type SearchIndexDoc = Pick<Card, 'id' | 'name' | 'desc'>;

export function createSearchIndex(
  cards: ReadonlyArray<SearchIndexDoc>,
): MiniSearch<SearchIndexDoc> {
  const index = new MiniSearch<SearchIndexDoc>({
    fields: ['name', 'desc'],
    storeFields: ['id'],
    searchOptions: {
      boost: { name: 3, desc: 1 },
      prefix: true,
      fuzzy: (term) => (term.length >= 4 ? 0.2 : false),
      combineWith: 'AND',
    },
  });
  index.addAll(cards);
  return index;
}

export function querySearchIndex(index: MiniSearch<SearchIndexDoc>, rawQuery: string): number[] {
  const query = rawQuery.trim();
  if (query.length === 0) {
    return [];
  }
  const results = index.search(query);
  return results.map((entry) => Number(entry.id));
}
