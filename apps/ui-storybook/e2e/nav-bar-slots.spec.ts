import { expect, test } from '@playwright/test';

test('NavBar slot stories render and Center follows public part variants', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const name of ['start-content', 'center-variants', 'end-actions']) {
    await page.goto(`/iframe.html?id=compositions-nav-bar--${name}&viewMode=story`);
    await expect(page.locator('.nav-bar__root').first()).toBeVisible();
  }
  await page.goto('/iframe.html?id=compositions-nav-bar--center-variants&viewMode=story');
  const cases = page.locator('[data-variant-grid] > [data-variant]');
  await expect(cases).toHaveCount(4);
  for (const variant of ['default', 'prominent', 'custom', 'empty']) {
    const center = page.locator(`[data-variant="Variant: ${variant}"] .nav-bar__center`);
    await expect(center).toHaveAttribute('data-variant', variant);
  }
  await page.goto(
    '/iframe.html?id=compositions-nav-bar--center-playground&viewMode=story&args=variant:prominent',
  );
  await expect(page.locator('.nav-bar__center')).toHaveAttribute('data-variant', 'prominent');
  expect(errors).toEqual([]);
});
