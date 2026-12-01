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

test.describe('Deck Import & Export (fixture-backed)', () => {
  test('imports YDK with unknown passcode report, opens #deck= share URL, and passes axe', async ({
    page,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/deck');

    await page.getByRole('button', { name: 'Import / Export' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const axeDialog = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axeDialog.violations).toEqual([]);

    await dialog
      .getByLabel(/Paste \.ydk content/i)
      .fill('#main\n89631139\n99999999\n#extra\n23995346\n!side');

    await expect(dialog.getByText(/Import preview: Main 2 · Extra 1 · Side 0/i)).toBeVisible();
    await expect(dialog.getByText(/Unknown passcodes \(1\): 99999999/i)).toBeVisible();

    await dialog.getByRole('button', { name: 'Import as new deck' }).click();
    await expect(page.getByRole('heading', { name: /Main Deck \(2 \/ 40–60\)/i })).toBeVisible();

    // AC-6.1: open share URL fragment directly
    await page.goto('/deck#deck=ydke%3A%2F%2F15pYAQ%3D%3D!6nFuAQ%3D%3D!!');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Import preview: Main 1 · Extra 1 · Side 0/i)).toBeVisible();
  });
});
