import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('opens the creation guide, copies a command and follows Core with the keyboard', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/get-started/create-sambl-app');
  const navigation = page.getByRole('navigation', { name: 'Component reference' });
  const guides = navigation.getByRole('region', { name: 'Get Started' });
  await expect(guides.getByRole('link', { name: 'Create Sambl App' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { name: 'Create Sambl App', level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Page sections' })).toContainText(
    'Choose the repository layout',
  );
  await expect(page.locator('#layout')).toContainText('apps/web');
  const create = page.locator('#create');
  await expect(create.locator('pre[aria-label="Start the wizard"]')).toHaveText(
    'pnpm dlx @sambl/create-app@latest my-app',
  );
  await expect(create.locator('pre[aria-label="Show all options"]')).toHaveText(
    'pnpm dlx @sambl/create-app@latest --help',
  );
  await expect(page.locator('#package-manager')).toContainText('--silent --no-install');
  await expect(page.locator('#next')).toContainText('Input.ClearTrigger');
  await expect(create.locator('pre[aria-label="Create a Next.js app"]')).toContainText(
    'pnpm create @sambl/app my-app --template next',
  );
  await create.getByRole('button', { name: 'Copy Create a Next.js app' }).click();
  await expect(
    create
      .getByRole('button', { name: 'Copy Create a Next.js app' })
      .locator('..')
      .locator('output'),
  ).toContainText('Copied');
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('pnpm create @sambl/app my-app --template next');
  await guides.getByRole('link', { name: 'Core', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/get-started\/core$/);
  await expect(page.getByRole('heading', { name: 'Core', level: 1 })).toBeVisible();
  await expect(guides.getByRole('link', { name: 'Core', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('combobox', { name: 'Search documentation' }).fill('turborepo');
  await page
    .getByRole('option', { name: 'Create Sambl App · Choose the repository layout' })
    .click();
  await expect(page).toHaveURL(/\/get-started\/create-sambl-app#layout$/);
  await expect(page.locator('#layout h2')).toBeVisible();
  const issues = await new AxeBuilder({ page }).include('.ui-navigation').analyze();
  expect(issues.violations).toEqual([]);
});

test.describe('small screens', () => {
  test.use({ viewport: { width: 375, height: 810 }, hasTouch: true });
  test('keeps the guide and navigation usable on a narrow screen', async ({ page }) => {
    await page.goto('/actions/button');
    await page.getByRole('button', { name: 'Browse components' }).tap();
    const guides = page
      .getByRole('navigation', { name: 'Component reference' })
      .getByRole('region', { name: 'Get Started' });
    await expect(guides.getByRole('link', { name: 'Core', exact: true })).toBeVisible();
    await guides.getByRole('link', { name: 'Create Sambl App' }).tap();
    await expect(page.getByRole('heading', { name: 'Create Sambl App', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Browse components' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    const issues = await new AxeBuilder({ page }).include('#main-content').analyze();
    expect(issues.violations).toEqual([]);
  });
});
