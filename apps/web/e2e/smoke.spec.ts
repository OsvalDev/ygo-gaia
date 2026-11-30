import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('app shell renders landmarks, keyboard skip link, and passes axe WCAG 2.2 AA', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/YGO Gaia/i);
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('navigation', { name: /primary/i })).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: /ygo gaia/i })).toBeVisible();

  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: /skip to main content/i });
  await expect(skipLink).toBeFocused();
  await skipLink.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();

  const accessibilityResults = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();

  expect(accessibilityResults.violations).toEqual([]);
});
