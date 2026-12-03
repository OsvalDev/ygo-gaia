import { fireEvent, render, screen } from '@testing-library/react';
import type { Card, CardManifest, CardsPayload } from '@ygo-gaia/deck-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import fixtureCardsJson from '../../../../../packages/card-data/fixtures/cards.fixture.json';
import fixtureManifestJson from '../../../../../packages/card-data/fixtures/manifest.fixture.json';
import { DEFAULT_FILTER_STATE } from '../card-search/filters.js';
import { useCardSearchStore } from '../card-search/store.js';

import { AuditPage } from './AuditPage.js';

const FIXTURE_CARDS: Card[] = (fixtureCardsJson as CardsPayload).cards.map((card) =>
  card.id === 73915052
    ? {
        ...card,
        image: {
          small: 'images/small/73915052.webp',
          large: 'images/large/73915052.webp',
          cropped: null,
        },
      }
    : card,
);

const FIXTURE_MANIFEST = fixtureManifestJson as CardManifest;

describe('AuditPage', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 900,
      height: 640,
      top: 0,
      left: 0,
      bottom: 640,
      right: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    useCardSearchStore.setState({
      cards: FIXTURE_CARDS,
      manifest: FIXTURE_MANIFEST,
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

  it('displays overall/category coverage, filters tokens/variants/missing, and searches by passcode', () => {
    render(<AuditPage />);

    expect(screen.getByRole('heading', { name: /Catalog & Image Audit/i })).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: /Overall catalog image coverage/i }),
    ).toHaveAttribute('aria-valuenow', '2');
    expect(screen.getByRole('status')).toHaveTextContent('Showing 50 of 50 entries');

    // Filter to Tokens
    fireEvent.click(screen.getByRole('button', { name: /Tokens \(1\)/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 50 entries');
    expect(screen.getByText('Sheep Token')).toBeInTheDocument();
    expect(screen.getByText('#73915052')).toBeInTheDocument();

    // Filter to Variants
    fireEvent.click(screen.getByRole('button', { name: /Variants \(1\)/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 50 entries');
    expect(screen.getByText('#46986415')).toBeInTheDocument();
    expect(screen.getByText('alias #46986414')).toBeInTheDocument();

    // Filter to Missing image and search by passcode
    fireEvent.click(screen.getByRole('button', { name: /Missing image \(49\)/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Showing 49 of 50 entries');

    fireEvent.change(screen.getByLabelText(/Filter by name or passcode/i), {
      target: { value: '89631139' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 50 entries');
    expect(screen.getByText('Blue-Eyes White Dragon')).toBeInTheDocument();
  });
});
