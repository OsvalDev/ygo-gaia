import { DndContext } from '@dnd-kit/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card, DeckZone } from '@ygo-gaia/deck-core';
import { describe, expect, it, vi } from 'vitest';

import { DeckZoneGrid } from './DeckZoneGrid.js';

const CARD: Card = {
  id: 1,
  alias: null,
  name: 'Test Card',
  desc: '',
  typeFlags: ['Monster', 'Effect'],
  frameType: 'effect',
  isToken: false,
  formatLegality: 'tcg-ocg',
  attribute: 'DARK',
  race: 'Spellcaster',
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

function getZoneTitle(zone: DeckZone): string {
  if (zone === 'main') {
    return 'Main';
  }
  return zone === 'extra' ? 'Extra' : 'Side';
}

function renderGrid(
  zone: DeckZone,
  cardCount: number,
  card = CARD,
  onMoveZone = vi.fn(),
  cardIndex = new Map([[card.id, card]]),
) {
  return render(
    <DndContext>
      <DeckZoneGrid
        zone={zone}
        title={`${getZoneTitle(zone)} Deck`}
        limitLabel={zone === 'main' ? '40–60' : '0–15'}
        cardIds={Array.from({ length: cardCount }, (_, index) => index + 1)}
        cardIndex={cardIndex}
        format="tcg"
        highlightedCardIds={[]}
        selectedCardId={null}
        onAddCard={vi.fn()}
        onSelectCard={vi.fn()}
        onRemove={vi.fn()}
        onMoveZone={onMoveZone}
      />
    </DndContext>,
  );
}

describe('DeckZoneGrid', () => {
  it.each([
    [0, 10],
    [50, 10],
    [51, 11],
    [55, 11],
    [56, 12],
    [60, 12],
  ])('uses %i Main Deck cards to determine %i columns', (count, columns) => {
    renderGrid('main', count);

    expect(
      screen.getByRole('region', { name: 'Main Deck zone' }).querySelector('.grid'),
    ).toHaveStyle(`grid-template-columns: repeat(${String(columns)}, minmax(0, 1fr))`);
  });

  it('renders Main Deck cards in one grid without type subsections', () => {
    const spell: Card = { ...CARD, id: 2, frameType: 'spell', typeFlags: ['Spell'] };
    const trap: Card = { ...CARD, id: 3, frameType: 'trap', typeFlags: ['Trap'] };
    renderGrid(
      'main',
      3,
      CARD,
      vi.fn(),
      new Map([
        [1, CARD],
        [2, spell],
        [3, trap],
      ]),
    );

    const region = screen.getByRole('region', { name: 'Main Deck zone' });
    expect(region.querySelectorAll('.grid')).toHaveLength(1);
    expect(region.querySelectorAll('.deck-zone-card')).toHaveLength(3);
    expect(screen.queryByRole('heading', { name: /Monsters|Spells|Traps/ })).toBeNull();
  });

  it.each(['extra', 'side'] as const)('keeps 15 slots in one row for the %s deck', (zone) => {
    renderGrid(zone, 2);

    const region = screen.getByRole('region', {
      name: `${getZoneTitle(zone)} Deck zone`,
    });
    expect(region.querySelector('.grid')).toHaveStyle(
      'grid-template-columns: repeat(15, minmax(0, 1fr))',
    );
    expect(region.querySelectorAll('[aria-label^="Empty slot"]')).toHaveLength(13);
    expect(region.querySelector('.overflow-x-auto')).toBeNull();
  });

  it.each(['extra', 'side'] as const)('shows all empty slots in an empty %s deck', (zone) => {
    renderGrid(zone, 0);

    const region = screen.getByRole('region', {
      name: `${getZoneTitle(zone)} Deck zone`,
    });
    expect(region.querySelectorAll('[aria-label^="Empty slot"]')).toHaveLength(15);
  });

  it('removes reorder arrows while retaining drag handles', () => {
    renderGrid('main', 1);

    expect(
      screen.getByRole('button', { name: 'View details for Test Card in main' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /Move Test Card (earlier|later)/ })).toBeNull();
  });

  it('keeps add and remove controls together', () => {
    renderGrid('main', 1);

    const controls = screen.getByRole('group', { name: 'Test Card copy controls' });
    expect(controls).toContainElement(
      screen.getByRole('button', { name: 'Add another Test Card to main' }),
    );
    expect(controls).toContainElement(
      screen.getByRole('button', { name: 'Remove Test Card from main' }),
    );
  });

  it.each([
    ['effect', 'Main', 'main'],
    ['fusion', 'Extra', 'extra'],
  ] as const)(
    'moves a Side Deck %s card to its matching zone',
    async (frameType, label, target) => {
      const user = userEvent.setup();
      const onMoveZone = vi.fn();
      renderGrid('side', 1, { ...CARD, frameType }, onMoveZone);

      await user.click(screen.getByRole('button', { name: `Move Test Card to ${target}` }));

      expect(screen.getByRole('button', { name: `Move Test Card to ${target}` })).toHaveTextContent(
        label,
      );
      expect(onMoveZone).toHaveBeenCalledWith('side', 0, target, 'Test Card');
    },
  );
});
