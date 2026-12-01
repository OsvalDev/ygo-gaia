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

test.describe('Sandbox Board (fixture-backed)', () => {
  test('plays cards via keyboard, manages tokens/Xyz/utilities, persists snapshots & replays across reload, and passes axe', async ({
    page,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/deck');

    // Load demo deck (40 Main Deck cards)
    await page.getByRole('button', { name: /Blue-Eyes Chaos \(Demo\)/i }).click();
    await expect(page.getByRole('heading', { name: /Main Deck \(40 \/ 40–60\)/i })).toBeVisible();

    // Open lazy-loaded Sandbox tab
    await page.getByRole('tab', { name: 'Sandbox' }).click();
    await expect(page.getByText(/Sandbox — Blue-Eyes Chaos \(Demo\)/i)).toBeVisible();

    // Draw 5 cards
    await page.getByRole('button', { name: 'Draw 5' }).click();
    await expect(page.getByRole('heading', { name: 'Hand (5)' })).toBeVisible();

    // Select first card in hand and place into EMZ 1 or MMZ 1
    const handSection = page.getByRole('region', { name: 'Hand' });
    await handSection.locator('button').first().click();
    await expect(page.getByText(/Selected:/i)).toBeVisible();

    await page.getByLabel('MMZ 1').getByRole('button', { name: 'Place here' }).click();
    await expect(page.getByRole('heading', { name: 'Hand (4)' })).toBeVisible();

    // Select card in MMZ 1 and rotate/flip via keyboard shortcuts
    await page.getByLabel('MMZ 1').locator('button').first().click();
    await page.keyboard.press('r');
    await expect(page.getByText(/\(defense, face-up\)/i)).toBeVisible();
    await page.keyboard.press('f');
    await expect(page.getByText(/\(defense, face-down\)/i)).toBeVisible();

    // Add counter and note
    await page.getByRole('button', { name: '+1 Counter' }).click();
    await page.getByLabel('Note:').fill('Protected');
    await page.getByRole('button', { name: 'Save Note' }).click();

    // Attach Xyz material from Hand and detach to GY
    await page.getByRole('button', { name: 'Attach Xyz' }).click();
    await expect(page.getByText(/Xyz Materials \(1\)/i)).toBeVisible();
    await page.getByRole('button', { name: 'Detach to GY' }).click();
    await expect(page.getByText(/Xyz Materials \(0\)/i)).toBeVisible();

    // Spawn Token in open MMZ and remove it
    await page.getByRole('button', { name: '+ Token' }).click();
    await page.getByRole('button', { name: 'Sheep Token' }).click();
    await page.getByRole('button', { name: 'Spawn Token' }).click();
    await expect(page.getByRole('button', { name: /Sheep Token/i })).toBeVisible();

    await page.getByRole('button', { name: /Sheep Token/i }).click();
    await page.getByRole('button', { name: 'Remove Token' }).click();
    await expect(page.getByRole('button', { name: /Sheep Token/i })).toHaveCount(0);

    // Duel utilities
    await page.getByRole('button', { name: '-1000' }).click();
    await expect(page.getByText('LP: 7000')).toBeVisible();
    await page.getByRole('button', { name: 'MP1' }).click();
    await expect(page.getByRole('button', { name: 'MP1' })).toHaveAttribute('aria-pressed', 'true');

    // Save Snapshot & Replay
    await page.getByLabel('Snapshot or replay name').fill('Turn 1 Setup');
    await page.getByRole('button', { name: 'Save Snapshot' }).click();
    await expect(page.getByText('Turn 1 Setup', { exact: true })).toBeVisible();

    await page.getByLabel('Snapshot or replay name').fill('Combo Log');
    await page.getByRole('button', { name: 'Save Replay' }).click();
    await expect(page.getByText('Combo Log', { exact: true })).toBeVisible();

    // Accessibility check
    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    // Reload page and verify Dexie v4 persistence
    await page.reload();
    await page.getByRole('tab', { name: 'Sandbox' }).click();
    await expect(page.getByText('Turn 1 Setup', { exact: true })).toBeVisible();
    await expect(page.getByText('Combo Log', { exact: true })).toBeVisible();

    // Load snapshot and step through replay
    await page.getByRole('button', { name: 'Load' }).first().click();
    await expect(page.getByText('LP: 7000')).toBeVisible();

    await page.getByRole('button', { name: 'Play Replay' }).first().click();
    await expect(page.getByText(/Replay: Combo Log — Step 0 \//i)).toBeVisible();
    await page.getByRole('button', { name: 'Step Forward' }).click();
    await expect(page.getByText(/Replay: Combo Log — Step 1 \//i)).toBeVisible();
    await page.getByRole('button', { name: 'Exit Replay' }).click();
  });
});
