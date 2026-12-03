import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import cardsFixture from '../../../packages/card-data/fixtures/cards.fixture.json' with { type: 'json' };
import manifestFixture from '../../../packages/card-data/fixtures/manifest.fixture.json' with { type: 'json' };

const MANIFEST_JSON = JSON.stringify(manifestFixture);
const CARDS_JSON = JSON.stringify(cardsFixture);

async function mockCatalogRoutes(page: Page): Promise<void> {
  await page.route('**/manifest.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: MANIFEST_JSON,
    });
  });

  await page.route('**/cards.fixture.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: CARDS_JSON,
    });
  });
}

test.describe('Card search and filters (fixture-backed)', () => {
  test('loads 49 visible cards (excluding Tokens), searches with 1-char typo, filters ATK ?, restores URL, and passes axe', async ({
    page,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/cards');

    const status = page.getByRole('status').filter({ hasText: 'Showing' });
    await expect(status).toHaveText('Showing 49 cards');

    // Run WCAG 2.0/2.1/2.2 AA scan on /cards
    const initialAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(initialAxe.violations).toEqual([]);

    // Tokens are excluded from /cards search results (AC-2.1)
    const searchInput = page.getByLabel('Search cards');
    await searchInput.fill('Sheep');
    await expect(status).toHaveText('Showing 0 cards');

    // 1-char fuzzy typo search
    await searchInput.fill('Blue-Eyez');
    await expect(page.getByRole('button', { name: 'Blue-Eyes White Dragon' })).toBeVisible();

    // Clear query, then test ATK range + Include ? ATK semantics
    await searchInput.fill('');
    await expect(status).toHaveText('Showing 49 cards');

    await page.getByLabel('Min ATK').fill('4000');
    await expect(page.getByRole('button', { name: 'Slifer the Sky Dragon' })).toHaveCount(0);

    await page.getByLabel('Include ? ATK').check();
    await expect(page.getByRole('button', { name: 'Slifer the Sky Dragon' })).toBeVisible();

    // Copy URL and open in a fresh navigation to confirm URL state restoration (AC-3.1)
    const filteredUrl = page.url();
    expect(filteredUrl).toContain('atkMin=4000');
    expect(filteredUrl).toContain('atkUnknown=1');

    await page.goto(filteredUrl);
    await expect(page.getByLabel('Min ATK')).toHaveValue('4000');
    await expect(page.getByLabel('Include ? ATK')).toBeChecked();
    await expect(page.getByRole('button', { name: 'Slifer the Sky Dragon' })).toBeVisible();

    // Keyboard navigation: focus card button, open detail dialog with Enter, close with Escape
    const sliferButton = page.getByRole('button', { name: 'Slifer the Sky Dragon' });
    await sliferButton.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Slifer the Sky Dragon' })).toBeVisible();

    const dialogAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(dialogAxe.violations).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(sliferButton).toBeFocused();
  });

  test('reloads /cards offline via Service Worker and searches cached IndexedDB cards (AC-6.1)', async ({
    page,
    context,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/cards');

    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 49 cards',
    );

    // Wait for app-shell Service Worker registration to become active
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 49 cards',
    );
    await page.getByLabel('Search cards').fill('Stardust');
    await expect(page.getByRole('button', { name: 'Stardust Dragon' })).toBeVisible();
  });
});
