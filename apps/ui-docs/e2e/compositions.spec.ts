import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { componentRoute } from './reference-routes';

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((n) => n.target)])).toEqual([]);
}
test('finds only the owner of a qualified public part', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('listbox', { name: 'Documentation results' });
  for (const [owner, query, part] of [
    ['SegmentedControl', 'segment', 'Item'],
    ['SegmentedControl', 'SegmentedControl.Item.Label', 'Item.Label'],
    ['List', 'list-item', 'Item'],
    ['Cell', 'cell-addon', 'Addon'],
    ['List', 'List.Item.Title', 'Item.Title'],
    ['List', 'List.Item', 'Item'],
    ['Input', 'Input.AddonStart', 'AddonStart'],
  ]) {
    await page.getByLabel('Search documentation').fill(query);
    const result = nav.getByRole('option', { name: `${owner} · Anatomy`, exact: true });
    await expect(result).toContainText(`${owner}.${part}`);
    await expect(nav.locator('.ui-result-group')).toHaveCount(1);
    await result.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(owner);
  }
});
for (const name of ['modal', 'popup', 'fullscreen'])
  test(`${name} opens in a narrow viewport, closes and restores focus`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${componentRoute(name)}`);
    await page.getByRole('button', { name: 'Dark theme' }).click();
    const frame = page.frameLocator('iframe');
    const open = frame.getByRole('button', { name: `Open ${name}` });
    await open.press('Enter');
    const dialog = frame.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Done' })).toBeInViewport();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeInViewport();
    expect(await frame.locator('body').evaluate((b) => b.scrollWidth <= innerWidth)).toBe(true);
    await expect(frame.locator('[data-part="trigger"]').first()).toHaveAttribute('tabindex', '-1');
    await audit(page);
    for (let index = 0; index < 6; index++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(open).toBeFocused();
    await expect(open).not.toHaveAttribute('tabindex', '-1');
    await open.click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(open).toBeFocused();
  });

for (const name of ['select', 'dropdown']) {
  test(`opens the ${name} menu below its trigger in both themes`, async ({ page }) => {
    await page.goto(`${componentRoute(name)}`);
    const frame = page.frameLocator('iframe');
    for (const dark of [false, true]) {
      const theme = page.getByRole('button', { name: 'Dark theme' });
      if ((await theme.getAttribute('aria-pressed')) !== String(dark)) await theme.click();
      const trigger = frame.locator('button').first();
      await trigger.click();
      const menu = frame.getByRole(name === 'select' ? 'listbox' : 'menu');
      await expect(menu).toBeVisible();
      await expect
        .poll(async () => {
          const b = await trigger.boundingBox();
          const m = await menu.boundingBox();
          return b && m ? m.y >= b.y + b.height : false;
        })
        .toBeTruthy();
      await audit(page);
      await page.keyboard.press('Escape');
      await expect(menu).not.toBeVisible();
    }
  });
}
