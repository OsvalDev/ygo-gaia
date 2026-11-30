import { fireEvent, render, screen } from '@testing-library/react';
import type { CardsPayload } from '@ygo-gaia/deck-core';
import { describe, expect, it, vi } from 'vitest';

import fixtureCardsJson from '../../../../../../packages/card-data/fixtures/cards.fixture.json';

import { CardDetailDialog } from './CardDetailDialog.js';

const CARDS = (fixtureCardsJson as CardsPayload).cards;

describe('CardDetailDialog', () => {
  it('renders unknown (?) stats, Link markers (with — DEF), archetypes, and closes cleanly', () => {
    const slifer = CARDS.find((c) => c.name === 'Slifer the Sky Dragon');
    const decodeTalker = CARDS.find((c) => c.name === 'Decode Talker');
    expect(slifer).toBeDefined();
    expect(decodeTalker).toBeDefined();
    if (!slifer || !decodeTalker) {
      return;
    }

    const onClose = vi.fn();
    const { rerender } = render(<CardDetailDialog card={slifer} onClose={onClose} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Slifer the Sky Dragon' })).toBeInTheDocument();
    expect(screen.getAllByText('?').length).toBeGreaterThanOrEqual(2);

    rerender(<CardDetailDialog card={decodeTalker} onClose={onClose} />);
    expect(screen.getByText('LINK-3')).toBeInTheDocument();
    expect(screen.getByText(decodeTalker.linkMarkers.join(', '))).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Code Talker')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close card details' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
