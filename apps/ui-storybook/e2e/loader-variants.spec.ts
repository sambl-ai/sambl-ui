import { expect, test } from '@playwright/test';

test('Loader matrix contains only contract-supported tone and variant pairs', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-loader--all-variants&viewMode=story');
  const cases = page.locator('[data-variant-grid] [data-variant]');
  await expect(cases).toHaveCount(16);
  const labels = await cases.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-variant') ?? ''),
  );
  expect(labels.filter((label) => label.includes('Variant: static'))).toEqual([
    'Tone: dark · Variant: static',
    'Tone: light · Variant: static',
  ]);
  expect(labels).not.toContain('Tone: brand · Variant: static');
});

test('Loader playground resolves an incompatible control pair to a supported case', async ({
  page,
}) => {
  await page.goto(
    '/iframe.html?id=primitives-loader--playground&viewMode=story&args=variant:static;tone:brand',
  );
  const root = page.locator('.loader__root');
  await expect(root).toBeVisible();
  await expect(root).toHaveClass(/loader__root--variant_static/);
  await expect(root).toHaveClass(/loader__root--tone_dark/);
});
