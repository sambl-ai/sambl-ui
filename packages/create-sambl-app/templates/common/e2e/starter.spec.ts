import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the starter renders its first action and has no detectable accessibility violations @a11y', async ({
  page,
}) => {
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Start building with Sambl UI.' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sambl UI Starter', exact: true })).toHaveAttribute(
    'href',
    '#home',
  );
  await expect(page.getByRole('navigation', { name: 'Page navigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy first command' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('an unknown route has a way back home @a11y', async ({ page }) => {
  const response = await page.goto('/missing-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('link', { name: 'Go to home page' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Start building with Sambl UI.' }),
  ).toBeVisible();
});

test('an unknown route is server rendered with styles', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  const response = await page.goto('/missing-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.locator('.starter-not-found')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await page.close();
});
