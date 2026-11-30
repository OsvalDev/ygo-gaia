import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { DEFAULT_FILTER_STATE } from '../filters.js';
import { useCardSearchStore } from '../store.js';

import { FilterControls } from './FilterControls.js';
import { SearchToolbar } from './SearchToolbar.js';

describe('FilterControls and SearchToolbar', () => {
  beforeEach(() => {
    useCardSearchStore.setState({
      filters: DEFAULT_FILTER_STATE,
      searchMatchIds: null,
    });
  });

  it('updates frame, ATK range, include ? toggle, and clears filters', () => {
    render(<FilterControls availableArchetypes={['Blue-Eyes', 'Dark Magician']} />);

    fireEvent.click(screen.getByLabelText('Effect'));
    fireEvent.change(screen.getByLabelText('Min ATK'), { target: { value: '2500' } });
    fireEvent.click(screen.getByLabelText('Include ? ATK'));

    const state = useCardSearchStore.getState().filters;
    expect(state.frames).toEqual(['effect']);
    expect(state.atkMin).toBe(2500);
    expect(state.includeUnknownAtk).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    const reset = useCardSearchStore.getState().filters;
    expect(reset.frames).toEqual([]);
    expect(reset.atkMin).toBeNull();
    expect(reset.includeUnknownAtk).toBe(false);
  });

  it('updates search query, sort order, and view mode from SearchToolbar', () => {
    render(<SearchToolbar />);

    fireEvent.change(screen.getByLabelText('Search cards'), {
      target: { value: 'Stardust' },
    });
    fireEvent.change(screen.getByLabelText('Order'), { target: { value: 'desc' } });
    fireEvent.click(screen.getByRole('button', { name: 'List' }));

    const state = useCardSearchStore.getState().filters;
    expect(state.query).toBe('Stardust');
    expect(state.sortBy).toBe('relevance');
    expect(state.sortDir).toBe('desc');
    expect(state.viewMode).toBe('list');
  });
});
