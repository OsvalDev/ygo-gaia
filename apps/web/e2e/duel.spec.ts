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

test.describe('Engine Solo Duel (/duel)', () => {
  test('launches from /deck, plays Goldfish & Dummy Opponent turns with chains/battle, and passes axe', async ({
    page,
  }) => {
    await mockCatalogRoutes(page);
    await page.goto('/deck');

    // Load demo deck and navigate via Solo Duel (Engine) link
    await page.getByRole('button', { name: /Blue-Eyes Chaos \(Demo\)/i }).click();
    await expect(page.getByRole('heading', { name: /Main Deck \(40 \/ 40–60\)/i })).toBeVisible();
    await page.getByRole('link', { name: 'Solo Duel (Engine)' }).click();

    await expect(page).toHaveURL(/\/duel\?deckId=/);
    await expect(page.getByRole('heading', { name: /Solo Duel \(Engine\)/i })).toBeVisible();

    // Start in Dummy Opponent mode so opponent has a targetable monster on MMZ 3
    await page.getByRole('button', { name: 'Dummy Opponent' }).click();
    await page.getByRole('button', { name: 'Start Solo Duel' }).click();

    await expect(page.getByRole('heading', { name: 'Hand (5)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Legal Actions' })).toBeVisible();

    // Normal Summon a monster if available, or Activate a Spell
    const summonBtn = page.getByRole('button', { name: /^Normal Summon /i }).first();
    if ((await summonBtn.count()) > 0) {
      await summonBtn.click();
    }

    const activateBtn = page.getByRole('button', { name: /^Activate /i }).first();
    if ((await activateBtn.count()) > 0) {
      await activateBtn.click();
      await expect(page.getByRole('heading', { name: 'Chain Window' })).toBeVisible();
      await page.getByRole('button', { name: 'Pass / Resolve Chain' }).click();
    }

    // Enter Battle Phase and End Turn
    await page.getByRole('button', { name: 'Enter Battle Phase' }).click();
    await expect(page.getByRole('heading', { name: 'Battle Phase' })).toBeVisible();

    const attackBtn = page.getByRole('button', { name: /^Attack with /i }).first();
    if ((await attackBtn.count()) > 0) {
      await attackBtn.click();
    }

    await page.getByRole('button', { name: 'End Turn' }).click();
    await expect(page.getByText(/Turn 3 · Phase: MP1/i)).toBeVisible();

    // AGPL-3.0 notices
    await expect(page.getByRole('link', { name: 'ygopro-core' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Project Ignis CardScripts' })).toBeVisible();

    // Accessibility check
    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('boots real ocgcore-wasm (Lua rules) inside a browser ES module worker', async ({
    page,
  }) => {
    const wasmManifest = {
      ...manifestFixture,
      engine: {
        cdbUrl: '/mock-scripts/cards.cdb',
        scriptsCoreUrl: '/mock-scripts/core.json',
        scriptsBaseUrl: '/mock-scripts',
        scriptsSha256: 'e2e-mock',
      },
    };

    await page.route('**/manifest.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(wasmManifest),
      });
    });

    await page.route('**/cards.fixture.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: CARDS_JSON,
      });
    });

    await page.route('**/mock-scripts/core.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          'constant.lua':
            'LOCATION_DECK = 0x01\nLOCATION_HAND = 0x02\nLOCATION_MZONE = 0x04\nLOCATION_SZONE = 0x08\n',
          'utility.lua':
            'function GetID() return self_table, self_code end\nAuxiliary = {}\naux = Auxiliary\n',
        }),
      });
    });

    await page.route('**/mock-scripts/cards.cdb', async (route) => {
      await route.fulfill({ status: 404 });
    });

    await page.route('**/mock-scripts/c*.lua', async (route) => {
      await route.fulfill({ status: 404 });
    });

    await page.goto('/deck');
    await page.getByRole('button', { name: /Blue-Eyes Chaos \(Demo\)/i }).click();
    await page.getByRole('link', { name: 'Solo Duel (Engine)' }).click();
    await page.getByRole('button', { name: 'Start Solo Duel' }).click();

    await expect(page.getByText('ocgcore-wasm (Lua rules)')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Hand (5)' })).toBeVisible();
  });
});
