import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const categories = [
  'Actions',
  'Fields',
  'Selection',
  'Navigation',
  'Content',
  'Rows & Lists',
  'Status',
  'Overlays',
  'Layout',
];

test('groups public components under category routes and keeps navigation searchable', async ({
  page,
}) => {
  await page.goto('/actions/button');
  const nav = page.getByRole('navigation', { name: 'Component reference' });
  await expect(nav.getByRole('heading').first()).toHaveText('Get Started');
  for (const name of categories)
    await expect(nav.getByRole('region', { name }).getByRole('heading')).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Button', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await nav.getByRole('link', { name: 'Fields', exact: true }).click();
  await expect(page).toHaveURL(/\/fields$/);
  await expect(page.getByRole('heading', { name: 'Fields', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Input', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Search documentation' }).fill('Input');
  await expect(page.getByRole('option').filter({ hasText: 'Input' }).first()).toBeVisible();
  const issues = await new AxeBuilder({ page }).include('.ui-navigation').analyze();
  expect(issues.violations).toEqual([]);
});
