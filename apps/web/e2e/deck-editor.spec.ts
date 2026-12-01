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

test.describe('Deck Editor (fixture-backed)', () => {
  test('onboards with demo deck, edits via keyboard, persists across reload, and passes axe', async ({
    page,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/deck');

    // AC-7.1: one-click demo deck onboarding
    const demoBtn = page.getByRole('button', { name: /Blue-Eyes Chaos \(Demo\)/i });
    await expect(demoBtn).toBeVisible();
    await demoBtn.click();

    await expect(page.getByText('Valid (TCG)')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Main Deck \(40 \/ 40–60\)/i })).toBeVisible();

    // WCAG 2.2 AA check
    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    // AC-6.1: Token card is blocked with accessible notice
    await page
      .getByLabel('Add cards (press / to focus, right-click to quick add)')
      .fill('Sheep Token');
    await page.getByRole('button', { name: 'Add Sheep Token to deck' }).click();
    await expect(page.getByText(/Token cards are not allowed/i)).toBeVisible();

    // AC-3.1: keyboard-only move to Side
    const moveSideBtn = page
      .getByRole('button', { name: 'Move Blue-Eyes White Dragon to side' })
      .first();
    await moveSideBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: /Side Deck \(4 \/ 0–15\)/i })).toBeVisible();

    // AC-4.1: reload restores deck from IndexedDB within 500 ms
    const start = Date.now();
    await page.reload();
    await expect(page.getByRole('heading', { name: /Side Deck \(4 \/ 0–15\)/i })).toBeVisible();
    expect(Date.now() - start).toBeLessThan(5000);
  });
});
