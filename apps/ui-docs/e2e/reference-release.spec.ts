import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { format } from 'prettier';
import { choose, openPlayground } from './choose';
import { componentRoute } from './reference-routes';

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test('serves the Sambl mark declared as the documentation icon', async ({ page }) => {
  await page.goto('/');
  const icon = page.locator('head link[rel~="icon"]');
  await expect(icon).toHaveAttribute('href', '/favicon.svg');
  const response = await page.request.get(
    await icon.evaluate((link: HTMLLinkElement) => link.href),
  );
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
  const fallback = await page.request.get('/favicon.ico');
  expect(fallback.ok()).toBe(true);
  expect([...(await fallback.body()).subarray(0, 4)]).toEqual([0, 0, 1, 0]);
});

for (const width of [390, 1440])
  for (const theme of ['light', 'dark']) {
    test(`keeps Configure in place and focus visible at ${width} in ${theme}`, async ({ page }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 880 });
      for (const name of ['flex-button', 'field']) {
        await page.goto(`${componentRoute(name)}`);
        if (theme === 'dark' && name === 'flex-button') await click(page, 'Dark theme');
        if (name === 'field') await choose(page, 'Example', 'password');
        const panel = page.locator('.ui-playground-controls');
        const position = () =>
          panel.evaluate((el) => {
            const b = el.getBoundingClientRect();
            return [Math.round(b.x), Math.round(b.y + window.scrollY), Math.round(b.width)];
          });
        await expect(page.locator('iframe')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const original = await position();
        for (const tab of ['Code', 'Compare', 'Preview']) {
          await click(page, tab);
          if (tab === 'Code') {
            const pre = page.locator('pre[aria-label="Generated JSX"]');
            await expect(pre).toContainText("from '@sambl/ui'");
            const source = await pre.innerText();
            expect(source).toBe(
              (
                await format(source, { parser: 'babel-ts', printWidth: 80, singleQuote: true })
              ).trimEnd(),
            );
            await page.getByRole('button', { name: 'Copy Generated JSX' }).focus();
            await page.keyboard.press('Tab');
            await expect(pre).toBeFocused();
            await expect(pre).toHaveCSS('outline-style', 'solid');
            await expect(pre).toHaveCSS('outline-offset', '-3px');
            await expect(pre).toHaveCSS('overflow-x', 'auto');
            await pre.click();
            await audit(page);
          } else
            await expect(page.frameLocator('iframe').locator('.ui-example').first()).toBeVisible();
          expect(await position()).toEqual(original);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);
          const first = await page.locator('.ui-view-panel').boundingBox();
          const controls = await panel.boundingBox();
          if (!first || !controls) throw new Error('Missing playground');
          if (width < 1000) expect(controls.y + controls.height).toBeLessThanOrEqual(first.y + 1);
          else expect(controls.x).toBeGreaterThanOrEqual(first.x + first.width - 1);
        }
      }
    });
  }
test('positions tooltips by keyboard and pointer, closes and flips at an edge', async ({
  page,
}) => {
  // Leave room on both sides for the requested placement before testing a collision.
  await page.setViewportSize({ width: 1680, height: 900 });
  await page.goto('/overlays/tooltip');
  const frame = page.frameLocator('iframe');
  const trigger = frame.getByRole('button');
  const tip = frame.getByRole('tooltip');
  for (const placement of ['top', 'bottom · default', 'right-start', 'left']) {
    await choose(page, 'Placement', placement);
    await page.mouse.move(0, 0);
    if (placement === 'top') await trigger.focus();
    else await trigger.hover();
    await expect(tip).toBeVisible();
    await expect(tip).toHaveAttribute('data-placement', new RegExp(`^${placement.split(' ')[0]}`));
    await trigger.press('Escape');
    await expect(tip).toBeHidden();
  }
  await choose(page, 'Placement', 'top');
  await click(page, 'Code');
  await expect(page.locator('.ui-code-view')).toContainText("placement: 'top'");
  await expect(page.locator('.ui-code-view')).toContainText('--input example=top');
  await click(page, 'Preview');
  await trigger.evaluate((el) => {
    el.style.position = 'fixed';
    el.style.top = '2px';
  });
  await trigger.hover();
  await expect(tip).toHaveAttribute('data-placement', /^bottom/);
  await audit(page);
});
test('uses inherited and local Chips state while changing between radio and toggle buttons', async ({
  page,
}) => {
  await openPlayground(page, '/selection/chips');
  const f = page.frameLocator('iframe');
  const flag = (name: string) => page.getByRole('checkbox', { name, exact: true }).press('Space');
  const design = f.getByRole('button', { name: 'Design' });
  const code = f.getByRole('button', { name: 'Code' });
  await expect(f.getByRole('radio', { name: 'Design' })).toBeChecked();
  await flag('Multiple');
  await code.click();
  await expect(design).toHaveAttribute('aria-pressed', 'true');
  await expect(code).toHaveAttribute('aria-pressed', 'true');
  await code.press('Space');
  await expect(code).toHaveAttribute('aria-pressed', 'false');
  await code.press('ArrowLeft');
  await expect(design).toBeFocused();
  await design.press('ArrowRight');
  await expect(code).toBeFocused();
  await code.press('Enter');
  await expect(code).toHaveAttribute('aria-pressed', 'true');
  await choose(page, 'Example', 'One Chip Disabled');
  await flag('Disabled');
  await expect(code).toBeDisabled();
  await expect(design).toBeDisabled();
  await flag('Disabled');
  await expect(design).toBeDisabled();
  await expect(code).toBeEnabled();
  await expect(design).toHaveAttribute('aria-pressed', 'false');
  await expect(code).toHaveAttribute('aria-pressed', 'true');
  await flag('Multiple');
  await expect(f.getByRole('radio', { checked: true })).toHaveCount(1);
  await flag('Multiple');
  await choose(page, 'Example', 'Controlled value');
  await f.getByRole('button', { name: 'Books' }).click();
  await expect(f.locator('output')).toHaveText('design, books');
  await flag('Multiple');
  await expect(f.locator('output')).toHaveText('design');
  await flag('Multiple');
  await expect(f.getByRole('button', { name: 'Books' })).toHaveAttribute('aria-pressed', 'false');
  await audit(page);
  await click(page, 'Code');
  await expect(page.locator('.ui-code-view')).toContainText('<Chips.Root multiple');
  await expect(page.locator('.ui-code-view')).toContainText('--prop multiple=true');
});
for (const name of ['select', 'dropdown']) {
  test(`controls ${name} and accepts arbitrary item content in both themes`, async ({ page }) => {
    await page.goto(`${componentRoute(name)}`);
    await choose(page, 'Example', name === 'select' ? 'Custom item' : 'custom');
    const f = page.frameLocator('iframe');
    const menu = name === 'dropdown';
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await click(page, 'Dark theme');
      const trigger = f.getByRole(menu ? 'button' : 'combobox');
      if (!menu && theme === 'light') await expect(trigger).toContainText('Select a team');
      await trigger.press('Enter');
      const item = f.getByRole(menu ? 'menuitem' : 'option', {
        name: menu ? 'Duplicate' : 'Engineering',
      });
      await expect(item).toBeVisible();
      await expect(item.locator('.shared-cell__root')).toHaveCount(0);
      await audit(page);
      await page.keyboard.press(menu ? 'd' : 'e');
      await page.keyboard.press('Enter');
      await expect(item).toBeHidden();
      if (menu) await expect(f.locator('output')).toHaveText('Duplicate');
      else await expect(trigger).toContainText('Engineering');
    }
    await click(page, 'Code');
    await expect(page.locator('.ui-code-view')).toContainText(
      menu ? 'onOpenChange' : 'Select.CustomItemText',
    );
  });
}
test('masked inputs update the controlled value and breadcrumb gaps follow their tokens', async ({
  page,
}) => {
  await page.goto('/fields/field');
  await choose(page, 'Example', 'masked');
  const f = page.frameLocator('iframe');
  const masked = f.getByLabel('Access code');
  await masked.pressSequentially('AB1234');
  await expect(masked).toHaveValue('AB-1234');
  await page.goto('/navigation/breadcrumbs');
  const li = f.getByRole('listitem');
  await expect(li).toHaveCount(3);
  const link = await li.first().locator('a').boundingBox();
  const icon = await li.first().locator('.rich-icon__root').boundingBox();
  const next = await li.nth(1).locator('a').boundingBox();
  if (!link || !icon || !next) throw new Error('Missing breadcrumb');
  expect(icon.x - link.x - link.width).toBeCloseTo(4, 0);
  expect(icon.width).toBe(16);
  expect(next.x - icon.x - icon.width).toBeCloseTo(8, 0);
  await expect(li.last().locator('[aria-current="page"]')).toHaveCount(1);
  await audit(page);
});

test('tracks visible sections and describes the correct state owner', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/overlays/notification-provider');
  const active = page.locator('.ui-on-this-page a[aria-current="location"]');
  const api = page.locator('#api');
  await expect(api).toContainText('toaster.dismiss');
  await expect(api).not.toContainText('defaultValue or defaultOpen');
  await page.getByRole('link', { name: 'API & axes', exact: true }).click();
  await expect(active).toHaveText('API & axes');
  const link = page.getByRole('link', { name: 'Core style props' });
  expect(
    await link.evaluate(
      (e) =>
        e.parentElement &&
        getComputedStyle(e).fontSize === getComputedStyle(e.parentElement).fontSize,
    ),
  ).toBe(true);
  await page.locator('#anatomy').evaluate((e) => e.scrollIntoView());
  await expect(active).toHaveText('Anatomy');
  await api.evaluate((e) => e.scrollIntoView());
  await expect(active).toHaveText('API & axes');
  await link.click();
  await expect(active).toHaveText('Style props & tokens');
  await page.goBack();
  await expect(active).toHaveText('API & axes');
  await page.getByRole('link', { name: 'Events & accessibility', exact: true }).click();
  await expect(active).toHaveText('Events & accessibility');
});
