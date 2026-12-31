import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose } from './choose';

test('Checkbox renders its built-in check at each recipe size and copies only the indicator', async ({
  page,
}) => {
  await page.goto('/selection/checkbox');
  const frame = page.frameLocator('iframe');
  const input = frame.getByRole('checkbox', { name: 'Send email updates' });
  const mark = frame.locator('.checkbox__root > svg.checkbox__icon');
  for (const [size, box] of [
    ['400', '12px'],
    ['500', '16px'],
    ['600', '24px'],
  ] as const) {
    await choose(page, 'Size', size);
    await expect(input).toBeChecked();
    await expect(mark).toHaveCSS('width', box);
    await expect(mark).toHaveCSS('height', box);
    await expect(mark.locator('svg')).toHaveCount(0);
    await expect(mark.locator('path')).toHaveAttribute('fill', 'currentColor');
    await input.press('Space');
    await expect(input).not.toBeChecked();
    await expect(mark).toBeHidden();
    await input.press('Space');
    await expect(mark).toBeVisible();
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const code = page.locator('pre[aria-label="Generated JSX"]');
  await expect(code).toContainText('<Checkbox.Indicator />');
  await expect(code).not.toContainText(/Icon|<path/);
  await choose(page, 'Example', 'Custom indicator');
  await expect(code).toContainText('HeartIcon');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const favorite = frame.getByRole('checkbox', { name: 'Add to favorites' });
  await expect(favorite).toBeChecked();
  await expect(mark).toBeVisible();
  await expect(mark.locator('svg')).toHaveCount(0);
  await favorite.press('Space');
  await expect(mark).toBeHidden();
  await frame.getByText('Add to favorites').click();
  await expect(mark).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
