import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createEmptyDeck, type Card, type Deck } from '@ygo-gaia/deck-core';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { TestHandPanel } from './TestHandPanel.js';

function makeCard(id: number, name: string): Card {
  return {
    id,
    alias: null,
    name,
    desc: '',
    typeFlags: ['Monster'],
    frameType: 'effect',
    isToken: false,
    formatLegality: 'tcg-ocg',
    attribute: 'LIGHT',
    race: 'Dragon',
    level: 4,
    rank: null,
    linkRating: null,
    linkMarkers: [],
    pendulumScale: null,
    atk: 1500,
    def: 1200,
    archetypes: [],
    banlist: { tcg: 'unlimited', ocg: 'unlimited' },
    image: { small: null, large: null, cropped: null },
  };
}

function makeFixtureDeck(): { deck: Deck; cardIndex: Map<number, Card> } {
  const cardIndex = new Map<number, Card>();
  const main: number[] = [];
  for (let i = 1; i <= 20; i += 1) {
    const id = 1000 + i;
    cardIndex.set(id, makeCard(id, `Test Card ${String(i)}`));
    main.push(id, id);
  }
  const deck: Deck = {
    ...createEmptyDeck({ id: 'd1', name: 'Test Deck' }),
    main,
  };
  return { deck, cardIndex };
}

function Harness() {
  const [{ deck, cardIndex }] = useState(() => makeFixtureDeck());
  const [currentDeck, setCurrentDeck] = useState(deck);
  return (
    <TestHandPanel
      deck={currentDeck}
      cardIndex={cardIndex}
      onUpdateGroups={(groups) => {
        setCurrentDeck((prev) => ({ ...prev, probabilityGroups: groups }));
      }}
      onAnnounce={vi.fn()}
    />
  );
}

describe('TestHandPanel', () => {
  it('draws 5/6 cards, syncs turn order with probabilities, supports seed & draw-next, and computes overlapping group probabilities', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    // AC-1.1: Going 1st draws 5 cards
    expect(screen.getByText(/5 in hand · 35 left/i)).toBeInTheDocument();
    expect(screen.getByText(/Main 40 · Draw 5/i)).toBeInTheDocument();

    // Draw next card
    await user.click(screen.getByRole('button', { name: 'Draw next card' }));
    expect(screen.getByText(/6 in hand · 34 left/i)).toBeInTheDocument();

    // Synchronized Going 2nd (6) updates both hand and probability n
    await user.click(screen.getByRole('button', { name: 'Going 2nd (6)' }));
    expect(screen.getByText(/6 in hand · 34 left/i)).toBeInTheDocument();
    expect(screen.getByText(/Main 40 · Draw 6/i)).toBeInTheDocument();

    // AC-1.2: Deterministic seed
    const seedInput = screen.getByLabelText('Seed:');
    await user.clear(seedInput);
    await user.type(seedInput, '42');
    await user.click(screen.getByRole('button', { name: 'Apply seed' }));
    expect(screen.getByText('42')).toBeInTheDocument();

    // FR-004 & AC-4.1: Add overlapping groups
    await user.type(screen.getByLabelText('Group name'), 'Starters');
    await user.click(screen.getByRole('button', { name: 'Add group' }));

    const startersFieldset = screen.getByRole('group', { name: 'Cards in Starters' });
    const firstCardCheckbox = within(startersFieldset).getByRole('checkbox', {
      name: /^Test Card 1\s*×\s*2$/i,
    });
    await user.click(firstCardCheckbox);

    expect(screen.getByText('Exact')).toBeInTheDocument();
    expect(screen.getByText(/Combined probability/i)).toBeInTheDocument();

    // FR-006 & AC-5.1: Batch simulation with accessible table
    await user.selectOptions(screen.getByLabelText('Hands:'), '1000');
    await user.click(screen.getByRole('button', { name: 'Run simulation' }));
    expect(await screen.findByText(/Simulated 1000 hands/i)).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Groups satisfied' })).toBeInTheDocument();
  });
});
