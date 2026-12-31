import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('shows server-rendered content before hydration, with a recoverable error', async ({
  page,
}) => {
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/reference.json', async (route) => {
    await hold;
    await route.fulfill({ status: 503, body: 'Unavailable' });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What is Sambl UI?');
  await expect(page.locator('.docs-boot')).toHaveCount(0);
  await expect(page.locator('.ui-docs-shell')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toContainText('could not load');
  await page.unroute('**/reference.json');
  await page.getByRole('link', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What is Sambl UI?');
  await expect(page.locator('input[type="file"],iframe')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('deep links, reloads, history and the page sequence use paths', async ({ page }) => {
  await page.goto('/?component=button&section=items#api');
  await expect(page).toHaveURL(/\/actions\/button#api$/);
  await page.reload();
  await expect(page.locator('#api h2')).toBeInViewport();
  const nav = page.getByRole('navigation', { name: 'Page navigation' });
  await expect(nav.locator('a[rel=prev]')).toHaveAttribute('href', '/actions');
  await nav.locator('a[rel=next]').click();
  await expect(page).toHaveURL(/\/actions\/flex-button$/);
  await expect(page.getByRole('heading', { level: 1, name: 'FlexButton' })).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/actions\/button#api$/);
  await expect(page.locator('#api h2')).toBeInViewport();
  await page.getByRole('link', { name: 'Sambl UI Docs home' }).click();
  await expect(nav).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Overview', exact: true })).toHaveCount(0);
  await page.goto('/get-started');
  await expect(page).toHaveURL(/\/get-started$/);
  await expect(
    page.getByRole('navigation', { name: 'Get Started guides' }).getByRole('link'),
  ).toHaveCount(3);
  await expect(nav.locator('a[rel=prev]')).toHaveCount(0);
  await expect(nav.locator('a[rel=next]')).toHaveAttribute('href', '/get-started/installation');
  await page.goto('/actions/unknown');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});

test('guide cards, section links, and package manager commands work together', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/get-started');
  const installationCard = page
    .getByRole('navigation', { name: 'Get Started guides' })
    .getByRole('link', {
      name: /Installation/,
    });
  await expect(installationCard).toHaveCSS('text-decoration-line', 'none');
  await installationCard.click();
  const headingLink = page.getByRole('link', { name: 'Copy link to Install the packages' });
  await expect(headingLink).toHaveAttribute('href', '#packages');
  await headingLink.click();
  await expect(page).toHaveURL(/\/get-started\/installation#packages$/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/get-started\/installation#packages$/,
  );
  const install = page.getByRole('group', { name: 'Install Sambl UI package manager' });
  await install.getByRole('button', { name: 'npm', exact: true }).click();
  await expect(install.getByRole('button', { name: 'npm', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('main')).toContainText('npm install @sambl/ui @sambl/ui-config');
  await page.getByRole('button', { name: 'Copy Install Sambl UI' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'npm install @sambl/ui @sambl/ui-config',
  );
  await install.getByRole('button', { name: 'yarn' }).click();
  await expect(page.getByRole('main')).toContainText('yarn add @sambl/ui @sambl/ui-config');
  await install.getByRole('button', { name: 'bun' }).click();
  await expect(page.getByRole('main')).toContainText('bun add @sambl/ui @sambl/ui-config');
  await install.getByRole('button', { name: 'npm', exact: true }).click();
  await page.goto('/get-started/create-sambl-app');
  await expect(
    page
      .getByRole('group', { name: /package manager/ })
      .first()
      .getByRole('button', { name: 'npm', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('main')).toContainText('npx @sambl/create-sambl-app');
  await page
    .getByRole('group', { name: /package manager/ })
    .first()
    .getByRole('button', { name: 'pnpm' })
    .click();
});

test('brand uses the favicon and retains its colors in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const icon = page.getByRole('link', { name: 'Sambl UI Docs home' }).locator('img').first();
  await expect(icon).toHaveAttribute('src', '/favicon.svg');
  await expect(icon).toHaveCSS('filter', 'none');
});

test('installation documents the registry and Core stays focused on shared properties', async ({
  page,
}) => {
  await page.goto('/get-started/installation');
  const main = page.getByRole('main');
  await expect(main).toContainText('SamblProvider');
  await expect(main).toContainText('pnpm add @sambl/ui');
  await page.goto('/get-started/core');
  await expect(main.getByRole('link', { name: 'Explore Button' })).toHaveCount(0);
  await page.goto('/get-started/create-sambl-app');
  await expect(main).not.toContainText(/\.tgz|--packs|before publication|pnpm ui:starter/);
  await page.goto('/actions/button');
  await expect(main.getByRole('heading', { name: 'Button', level: 1 })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(
    /Load project|Token contract|Download generator reference/,
  );
});
