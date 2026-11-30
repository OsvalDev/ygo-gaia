import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { DEFAULT_FILTER_STATE } from './filters.js';
import { useCardSearchStore } from './store.js';
import { useUrlFilterSync } from './useUrlFilterSync.js';

describe('Card search Zustand store and URL sync', () => {
  beforeEach(() => {
    useCardSearchStore.setState({
      cards: [],
      manifest: null,
      catalogStatus: 'idle',
      isRefreshing: false,
      staleNotice: null,
      storageCorrupted: false,
      errorMessage: null,
      filters: DEFAULT_FILTER_STATE,
      searchMatchIds: null,
      searchDurationMs: 0,
    });
  });

  it('switches sortBy to relevance when entering a query and resets cleanly', () => {
    const store = useCardSearchStore.getState();
    store.updateFilter('query', 'dragon');
    expect(useCardSearchStore.getState().filters.sortBy).toBe('relevance');

    store.updateFilter('frames', ['normal']);
    store.resetFilters();
    expect(useCardSearchStore.getState().filters.query).toBe('');
    expect(useCardSearchStore.getState().filters.frames).toEqual([]);
    expect(useCardSearchStore.getState().filters.sortBy).toBe('name');
  });

  it('hydrates filters from URL on mount and updates URL when filters change', () => {
    const { result } = renderHook(
      () => {
        useUrlFilterSync();
        return useLocation().search;
      },
      {
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={['/cards?q=stardust&attr=WIND']}>{children}</MemoryRouter>
        ),
      },
    );

    expect(useCardSearchStore.getState().filters.query).toBe('stardust');
    expect(useCardSearchStore.getState().filters.attributes).toEqual(['WIND']);

    act(() => {
      useCardSearchStore.getState().updateFilter('atkMin', 2000);
    });

    expect(result.current).toContain('atkMin=2000');
    expect(result.current).toContain('q=stardust');
  });
});
