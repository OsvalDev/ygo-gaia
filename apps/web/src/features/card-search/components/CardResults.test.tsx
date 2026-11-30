import { fireEvent, render, screen } from '@testing-library/react';
import type { Card, CardsPayload } from '@ygo-gaia/deck-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import fixtureCardsJson from '../../../../../../packages/card-data/fixtures/cards.fixture.json';
import { DEFAULT_FILTER_STATE } from '../filters.js';
import { useCardSearchStore } from '../store.js';

import { CardResults } from './CardResults.js';

const FIXTURE_CARDS: Card[] = (fixtureCardsJson as CardsPayload).cards.slice(0, 6);
const FIRST_CARD = FIXTURE_CARDS[0];

describe('CardResults', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 900,
      height: 700,
      top: 0,
      left: 0,
      bottom: 700,
      right: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    useCardSearchStore.setState({
      catalogStatus: 'ready',
      isRefreshing: false,
      staleNotice: null,
      storageCorrupted: false,
      errorMessage: null,
      filters: DEFAULT_FILTER_STATE,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('announces result count in aria-live and navigates cards with Arrow keys', () => {
    expect(FIRST_CARD).toBeDefined();
    if (FIRST_CARD === undefined) {
      return;
    }
    render(<CardResults cards={FIXTURE_CARDS} onResetStorage={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('Showing 6 cards');

    const firstButton = screen.getByRole('button', { name: FIRST_CARD.name });
    firstButton.focus();
    expect(firstButton).toHaveFocus();

    fireEvent.keyDown(firstButton, { key: 'ArrowRight' });
    expect(useCardSearchStore.getState().filters.selectedCardId).toBeNull();

    fireEvent.click(firstButton);
    expect(useCardSearchStore.getState().filters.selectedCardId).toBe(FIRST_CARD.id);
  });

  it('renders compact list mode and storage-corruption reset action', () => {
    expect(FIRST_CARD).toBeDefined();
    if (FIRST_CARD === undefined) {
      return;
    }
    useCardSearchStore.setState({
      filters: { ...DEFAULT_FILTER_STATE, viewMode: 'list' },
    });

    const { rerender } = render(<CardResults cards={FIXTURE_CARDS} onResetStorage={vi.fn()} />);
    expect(
      screen.getByRole('button', { name: new RegExp(FIRST_CARD.name, 'u') }),
    ).toBeInTheDocument();

    const resetSpy = vi.fn();
    useCardSearchStore.setState({
      catalogStatus: 'error',
      storageCorrupted: true,
      errorMessage: 'IndexedDB read failed',
    });
    rerender(<CardResults cards={[]} onResetStorage={resetSpy} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset local cache' }));
    expect(resetSpy).toHaveBeenCalledTimes(1);
  });
});
