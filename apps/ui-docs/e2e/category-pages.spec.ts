import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('category pages expose named component previews and navigable links', async ({ page }) => {
  await page.goto('/actions');
  const category = page.locator('.ui-category-page');
  await expect(category.getByRole('heading', { level: 1, name: 'Actions' })).toBeVisible();
  const cards = category.getByRole('list', { name: 'Actions components' }).getByRole('link');
  await expect(cards).toHaveCount(4);
  await expect(category.getByRole('link', { name: 'Explore Button' })).toHaveAttribute(
    'href',
    '/actions/button',
  );
  await expect(category.getByRole('link', { name: 'Explore Link' })).toBeVisible();
  await expect(category.locator('iframe')).toHaveCount(0);
  expect(
    (await new AxeBuilder({ page }).include('.ui-category-page').analyze()).violations,
  ).toEqual([]);
  await category.getByRole('link', { name: 'Explore Button' }).click();
  await expect(page).toHaveURL(/\/actions\/button$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Button' })).toBeVisible();
});

test('field previews fit a narrow viewport and remain keyboard navigable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/fields');
  const category = page.locator('.ui-category-page');
  await expect(
    category.getByRole('list', { name: 'Fields components' }).getByRole('link'),
  ).toHaveCount(5);
  await expect(category.getByRole('link', { name: 'Explore InlineInput' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  expect(
    (await new AxeBuilder({ page }).include('.ui-category-page').analyze()).violations,
  ).toEqual([]);
  await category.getByRole('link', { name: 'Explore Input' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/fields\/input$/);
});
