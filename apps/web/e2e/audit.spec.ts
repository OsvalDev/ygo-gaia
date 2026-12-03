import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { CardManifest, CardsPayload } from '@ygo-gaia/deck-core';

import cardsFixture from '../../../packages/card-data/fixtures/cards.fixture.json' with { type: 'json' };
import manifestFixture from '../../../packages/card-data/fixtures/manifest.fixture.json' with { type: 'json' };

const BASE_PAYLOAD = cardsFixture as CardsPayload;
const BASE_MANIFEST = manifestFixture as CardManifest;

const WITH_BASE_DARK_MAGICIAN_IMAGE: CardsPayload = {
  ...BASE_PAYLOAD,
  cards: BASE_PAYLOAD.cards.map((card) =>
    card.id === 46986414
      ? {
          ...card,
          image: {
            small: 'images/small/46986414.webp',
            large: 'images/large/46986414.webp',
            cropped: 'images/cropped/46986414.webp',
          },
        }
      : card,
  ),
};

async function computeSha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function mockCatalogRoutes(
  page: Page,
  baseManifest: CardManifest,
  payload: CardsPayload,
): Promise<void> {
  const sha256 = await computeSha256Hex(JSON.stringify(payload.cards));
  const manifest: CardManifest = { ...baseManifest, sha256 };

  await page.route('**/manifest.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(manifest),
    });
  });

  await page.route('**/cards.fixture.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(payload),
    });
  });

  await page.route('**/images/**', async (route) => {
    await route.fulfill({ status: 404, body: '' });
  });
}

test.describe('Catalog audit and variant visibility (Spec 011)', () => {
  test('omits imageless redundant alt-art variants on /cards while listing 100% of entries on /audit with 0 axe violations', async ({
    page,
  }) => {
    await mockCatalogRoutes(page, BASE_MANIFEST, WITH_BASE_DARK_MAGICIAN_IMAGE);

    // Base Dark Magician (#46986414) has image, so imageless alt (#46986415) & Token (#73915052) are hidden on /cards
    await page.goto('/cards');
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 48 cards',
    );
    await page.getByLabel('Search cards').fill('Dark Magician');
    await expect(page.getByRole('button', { name: 'Dark Magician' })).toHaveCount(1);

    // Navigate to /audit via subtle footer link
    await page.getByRole('link', { name: 'Catalog Audit' }).click();
    await expect(page).toHaveURL(/\/audit$/);
    await expect(page.getByRole('heading', { name: /Catalog & Image Audit/i })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 50 of 50 entries',
    );

    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    // Filter to Tokens
    await page.getByRole('button', { name: /Tokens \(1\)/i }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 1 of 50 entries',
    );
    await expect(page.getByText('Sheep Token')).toBeVisible();
    await expect(page.getByText('#73915052')).toBeVisible();

    // Filter to Variants
    await page.getByRole('button', { name: /Variants \(1\)/i }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 1 of 50 entries',
    );
    await expect(page.getByText('#46986415')).toBeVisible();
    await expect(page.getByText('alias #46986414')).toBeVisible();

    // Search by passcode
    await page.getByRole('button', { name: /All entries \(50\)/i }).click();
    await page.getByLabel(/Filter by name or passcode/i).fill('73915052');
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 1 of 50 entries',
    );
    await expect(page.getByText('Sheep Token')).toBeVisible();
  });
});
