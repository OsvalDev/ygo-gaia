import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card } from '@ygo-gaia/deck-core';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { DEFAULT_FILTER_STATE, useCardSearchStore } from '../card-search/index.js';

import { DeckEditorPage } from './DeckEditorPage.js';
import { useDeckEditorStore } from './store.js';

const FIXTURE_CARDS: Card[] = [
  {
    id: 89631139,
    alias: null,
    name: 'Blue-Eyes White Dragon',
    desc: 'Legendary dragon.',
    typeFlags: ['Monster', 'Normal'],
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
    image: { small: null, large: null, cropped: null },
  },
  {
    id: 73915052,
    alias: null,
    name: 'Sheep Token',
    desc: 'Token card.',
    typeFlags: ['Monster', 'Token'],
    frameType: 'token',
    isToken: true,
    formatLegality: 'tcg-ocg',
    attribute: 'EARTH',
    race: 'Beast',
    level: 1,
    rank: null,
    linkRating: null,
    linkMarkers: [],
    pendulumScale: null,
    atk: 0,
    def: 0,
    archetypes: [],
    banlist: { tcg: 'unlimited', ocg: 'unlimited' },
    image: { small: null, large: null, cropped: null },
  },
];

describe('DeckEditorPage', () => {
  beforeEach(() => {
    useCardSearchStore.setState({
      cards: FIXTURE_CARDS,
      filters: DEFAULT_FILTER_STATE,
      searchMatchIds: null,
      catalogStatus: 'ready',
      manifest: {
        version: 'v1',
        generatedAt: '2026-12-01T00:00:00Z',
        cardCount: FIXTURE_CARDS.length,
        sha256: 'abc',
        cardsUrl: 'cards.json',
        imagesBaseUrl: 'images',
        upstream: { babelCdbSha: 'a', lfListsSha: 'b' },
      },
    });
    useDeckEditorStore.setState({
      decks: [],
      activeDeckId: null,
      history: null,
      lastDeletedDeck: null,
      highlightedCardIds: [],
      storageWarning: null,
      announcement: '',
      copyLimitNotice: null,
      hydrated: true,
    });
  });

  it('offers one-click demo decks, blocks Token additions, and opens import preview', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DeckEditorPage />
      </MemoryRouter>,
    );

    const menuButton = screen.getByRole('button', { name: 'More deck actions' });
    await user.click(menuButton);
    const demoBtn = await screen.findByRole('menuitem', { name: /Blue-Eyes Chaos \(Demo\)/i });
    await user.click(demoBtn);

    expect(await screen.findByText(/Main Deck/i)).toBeInTheDocument();

    const searchSidebar = screen.getByRole('complementary', { name: 'Card search for deck' });
    await user.click(
      within(searchSidebar).getByRole('button', { name: 'View details for Sheep Token' }),
    );
    const addTokenBtn = screen.getByRole('button', {
      name: 'Add Sheep Token from card details to deck',
    });
    await user.click(addTokenBtn);

    expect(
      await screen.findByText(/Cannot add "Sheep Token": Token cards are not allowed/i),
    ).toBeInTheDocument();

    await user.click(menuButton);
    await user.click(screen.getByRole('menuitem', { name: 'Import / Export' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(/Paste \.ydk content/i),
      '#main\n89631139\n#extra\n!side',
    );
    expect(screen.getByText(/Import preview: Main 1 · Extra 0 · Side 0/i)).toBeInTheDocument();
  });

  it('creates a named deck from the actions menu and restores focus after closing', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DeckEditorPage />
      </MemoryRouter>,
    );

    const menuButton = screen.getByRole('button', { name: 'More deck actions' });
    await user.click(menuButton);
    expect(screen.getByRole('menuitem', { name: 'New deck' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(menuButton).toHaveFocus();

    await user.click(menuButton);
    await user.click(screen.getByRole('menuitem', { name: 'New deck' }));
    await user.type(screen.getByRole('textbox', { name: 'New deck name' }), 'Test Deck');
    await user.click(screen.getByRole('button', { name: 'Create deck' }));

    await waitFor(() => {
      expect(useDeckEditorStore.getState().getActiveDeck()?.name).toBe('Test Deck');
    });
    expect(menuButton).toHaveFocus();

    await user.click(menuButton);
    await user.click(screen.getByRole('menuitem', { name: 'New deck' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(menuButton).toHaveFocus();
  });

  it('shows selected card details and a visible notice after reaching three copies', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DeckEditorPage />
      </MemoryRouter>,
    );

    await user.click(
      screen.getByRole('button', { name: 'View details for Blue-Eyes White Dragon' }),
    );
    expect(screen.getByRole('heading', { name: 'Card details' })).toBeInTheDocument();
    expect(screen.getByText('Legendary dragon.')).toBeInTheDocument();

    const addButton = screen.getByRole('button', {
      name: 'Add Blue-Eyes White Dragon from card details to deck',
    });
    for (let count = 1; count <= 3; count += 1) {
      await user.click(addButton);
      await screen.findByText(`Added Blue-Eyes White Dragon to main.`);
      await screen.findByText(`Copies in deck: ${String(count)} / 3`);
    }
    await waitFor(() => {
      expect(
        screen
          .getAllByRole('alert')
          .some((alert) =>
            alert.textContent.includes(
              'Se alcanzó el límite de 3 cartas de "Blue-Eyes White Dragon"',
            ),
          ),
      ).toBe(true);
    });

    const addFromMain = screen.getAllByRole('button', {
      name: 'Add another Blue-Eyes White Dragon to main',
    })[0];
    expect(addFromMain).toBeDefined();
    if (addFromMain !== undefined) {
      await user.click(addFromMain);
    }
    expect(useDeckEditorStore.getState().copyLimitNotice).toContain('límite de 3');

    expect(useDeckEditorStore.getState().getActiveDeck()?.main).toHaveLength(3);
  });

  it('filters cards, applies sorting immediately, and shows save feedback', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DeckEditorPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(useDeckEditorStore.getState().hydrated).toBe(true);
    });
    const deck = await useDeckEditorStore.getState().createDeck('Sort test');
    const unsortedDeck = {
      ...deck,
      main: [73915052, 89631139],
    };
    useDeckEditorStore.setState({
      decks: [unsortedDeck],
      activeDeckId: deck.id,
    });

    const searchSidebar = screen.getByRole('complementary', { name: 'Card search for deck' });
    await user.click(within(searchSidebar).getByText('Advanced search'));
    await user.selectOptions(within(searchSidebar).getByLabelText('Monster type / race'), 'Dragon');
    expect(
      within(searchSidebar).getByRole('button', {
        name: 'View details for Blue-Eyes White Dragon',
      }),
    ).toBeInTheDocument();
    expect(
      within(searchSidebar).queryByRole('button', { name: 'View details for Sheep Token' }),
    ).not.toBeInTheDocument();
    expect(within(searchSidebar).queryByText('Blue-Eyes White Dragon')).not.toBeInTheDocument();
    expect(within(searchSidebar).queryByText(/In deck:/)).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Sort Main Deck by'), 'name');
    await waitFor(() => {
      expect(useDeckEditorStore.getState().getActiveDeck()?.main).toEqual([89631139, 73915052]);
      const mainZone = screen.getByRole('region', { name: 'Main Deck zone' });
      expect(
        within(mainZone)
          .getAllByRole('button', { name: /View details for .* in main/ })
          .map((button) => button.getAttribute('aria-label')),
      ).toEqual([
        'View details for Blue-Eyes White Dragon in main',
        'View details for Sheep Token in main',
      ]);
    });

    await user.click(screen.getByRole('button', { name: 'Save active deck' }));
    const noticeButton = await screen.findByRole('button', { name: 'Close deck notice' });
    expect(noticeButton.closest('[role="alert"]')).toHaveClass('copy-limit-toast');
    expect(noticeButton.closest('[role="alert"]')).toHaveTextContent(
      /Saved deck "Sort test"\.|Browser storage is unavailable or full/,
    );
  });
});
