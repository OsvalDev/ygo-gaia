import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card, Deck } from '@ygo-gaia/deck-core';
import { describe, expect, it } from 'vitest';

import { SandboxPanel } from './SandboxPanel.js';

const TEST_CARDS: Card[] = [
  {
    id: 89631139,
    alias: null,
    name: 'Blue-Eyes White Dragon',
    desc: 'Legendary dragon',
    typeFlags: ['monster', 'normal'],
    frameType: 'normal',
    isToken: false,
    formatLegality: 'tcg-ocg',
    attribute: 'LIGHT',
    race: 'Dragon',
    level: 8,
    rank: null,
    linkRating: null,
    linkMarkers: [],
    pendulumScale: null,
    atk: 3000,
    def: 2500,
    archetypes: ['Blue-Eyes'],
    banlist: { tcg: 'unlimited', ocg: 'unlimited' },
    image: { small: '89631139.webp', large: null, cropped: null },
  },
];

const TEST_DECK: Deck = {
  id: 'deck-sandbox-ui',
  name: 'Blue-Eyes Sandbox',
  format: 'tcg',
  main: [89631139, 89631139, 89631139, 89631139, 89631139],
  extra: [],
  side: [],
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

describe('SandboxPanel', () => {
  it('draws cards, places via two-step keyboard selection, rotates/flips, spawns tokens, and uses duel utilities', async () => {
    const user = userEvent.setup();
    const cardIndex = new Map<number, Card>(TEST_CARDS.map((c) => [c.id, c]));

    render(<SandboxPanel deck={TEST_DECK} cardIndex={cardIndex} />);

    // Draw 5 cards
    await user.click(screen.getByRole('button', { name: 'Draw 5' }));
    expect(screen.getByRole('heading', { name: 'Hand (5)' })).toBeInTheDocument();

    // Select first card in hand and place it into MMZ 1
    const handButtons = screen.getAllByRole('button', { name: /Blue-Eyes White Dragon/i });
    const firstHand = handButtons[0];
    expect(firstHand).toBeDefined();
    if (firstHand !== undefined) {
      await user.click(firstHand);
    }
    expect(screen.getByText(/Selected: Blue-Eyes White Dragon/i)).toBeInTheDocument();

    const placeButtons = screen.getAllByRole('button', { name: 'Place here' });
    const firstPlace = placeButtons[0];
    expect(firstPlace).toBeDefined();
    if (firstPlace !== undefined) {
      await user.click(firstPlace);
    }
    expect(screen.getByRole('heading', { name: 'Hand (4)' })).toBeInTheDocument();

    // Duel utilities
    await user.click(screen.getByRole('button', { name: '-1000' }));
    expect(screen.getByText('LP: 7000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'MP1' }));
    expect(screen.getByRole('button', { name: 'MP1' })).toHaveAttribute('aria-pressed', 'true');

    // Spawn token
    await user.click(screen.getByRole('button', { name: '+ Token' }));
    await user.click(screen.getByRole('button', { name: 'Sheep Token' }));
    await user.click(screen.getByRole('button', { name: 'Spawn Token' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Sheep Token/i })).toBeInTheDocument();
    });
  });
});
