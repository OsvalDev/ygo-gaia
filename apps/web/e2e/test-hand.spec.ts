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

test.describe('Test Hand & Probabilities (fixture-backed)', () => {
  test('draws hands, enforces seed determinism, computes overlapping group probabilities, persists across reload, and passes axe', async ({
    page,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/deck');

    // Load demo deck (40 Main Deck cards)
    await page.getByRole('button', { name: /Blue-Eyes Chaos \(Demo\)/i }).click();
    await expect(page.getByRole('heading', { name: /Main Deck \(40 \/ 40–60\)/i })).toBeVisible();

    // Switch to lazy-loaded Test Hand tab
    await page.getByRole('tab', { name: 'Test Hand' }).click();
    await expect(page.getByText(/5 in hand · 35 left/i)).toBeVisible();
    await expect(page.getByText(/Main 40 · Draw 5/i)).toBeVisible();

    // AC-1.1 & AC-2.1: Going 2nd (6) + Draw next card + Redraw
    await page.getByRole('button', { name: 'Going 2nd (6)' }).click();
    await expect(page.getByText(/6 in hand · 34 left/i)).toBeVisible();
    await expect(page.getByText(/Main 40 · Draw 6/i)).toBeVisible();

    await page.getByRole('button', { name: 'Draw next card' }).click();
    await expect(page.getByText(/7 in hand · 33 left/i)).toBeVisible();

    await page.getByRole('button', { name: 'Redraw' }).click();
    await expect(page.getByText(/6 in hand · 34 left/i)).toBeVisible();

    // AC-1.2: Identical seed reproduces identical hand
    const seedInput = page.getByLabel('Seed:');
    await seedInput.fill('777');
    await page.getByRole('button', { name: 'Apply seed' }).click();
    const firstHandText = await page
      .getByRole('region', { name: 'Opening hand simulator' })
      .locator('ul')
      .innerText();
    await page.getByRole('button', { name: 'Redraw' }).click();
    await seedInput.fill('777');
    await page.getByRole('button', { name: 'Apply seed' }).click();
    const secondHandText = await page
      .getByRole('region', { name: 'Opening hand simulator' })
      .locator('ul')
      .innerText();
    expect(secondHandText).toBe(firstHandText);

    // AC-4.1: Overlapping groups + exact calculation + persistence across reload
    await page.getByLabel('Group name').fill('Starters');
    await page.getByRole('button', { name: 'Add group' }).click();
    await page
      .getByRole('group', { name: 'Cards in Starters' })
      .getByLabel(/Blue-Eyes White Dragon/i)
      .check();

    await page.getByLabel('Group name').fill('Extenders');
    await page.getByRole('button', { name: 'Add group' }).click();
    await page
      .getByRole('group', { name: 'Cards in Extenders' })
      .getByLabel(/Blue-Eyes White Dragon/i)
      .check();

    await expect(page.getByText('Exact')).toBeVisible();
    await expect(page.getByText(/Combined probability/i)).toBeVisible();

    // Batch simulation + accessible histogram
    await page.getByLabel('Hands:').selectOption('1000');
    await page.getByRole('button', { name: 'Run simulation' }).click();
    await expect(page.getByText(/Simulated 1000 hands/i)).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Groups satisfied' })).toBeVisible();

    // AC-5.1: WCAG 2.2 AA check
    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    // Persistence across reload (Dexie v3)
    await page.reload();
    await page.getByRole('tab', { name: 'Test Hand' }).click();
    await expect(page.getByRole('group', { name: 'Cards in Starters' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Cards in Extenders' })).toBeVisible();
  });
});
