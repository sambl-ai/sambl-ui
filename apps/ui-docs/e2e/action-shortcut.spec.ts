import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose } from './choose';
import { componentRoute } from './reference-routes';

for (const family of ['button', 'flex-button']) {
  test(`${family} shows a separated shortcut hint without claiming a keyboard binding`, async ({
    page,
  }) => {
    await page.goto(`${componentRoute(family)}`);
    await choose(page, 'Composition', 'shortcut');
    const button = page.frameLocator('iframe').getByRole('button', { name: 'Save changes' });
    const content = button.locator(
      family === 'button' ? '.button__label' : '.flex-button__content',
    );
    const key = content.locator('kbd');
    await expect(key).toHaveText('⌘S');
    await expect(key).toHaveAttribute('aria-hidden', 'true');
    for (const size of ['300', '600']) {
      await choose(page, 'Size', size);
      await expect(button).toHaveAccessibleName('Save changes');
      const spacing = await content.evaluate((element) => {
        const text = element.firstChild;
        const key = element.querySelector('kbd');
        const root = element.closest('button');
        if (!text || !key || !root) throw new Error('Shortcut parts are missing');
        const range = document.createRange();
        range.selectNodeContents(text);
        const labelRect = range.getBoundingClientRect();
        const keyRect = key.getBoundingClientRect();
        const contentRect = element.getBoundingClientRect();
        const rootRect = root.getBoundingClientRect();
        return {
          gap: keyRect.left - labelRect.right,
          centerOffset: Math.abs(
            (labelRect.top + labelRect.bottom) / 2 - (keyRect.top + keyRect.bottom) / 2,
          ),
          leftInset: contentRect.left - rootRect.left,
          rightInset: rootRect.right - contentRect.right,
          bottomOverflow: keyRect.bottom - rootRect.bottom,
        };
      });
      expect(spacing.gap).toBeGreaterThanOrEqual(3);
      expect(spacing.centerOffset).toBeLessThan(4);
      expect(spacing.leftInset).toBeGreaterThanOrEqual(-1);
      expect(spacing.rightInset).toBeGreaterThanOrEqual(-1);
      expect(spacing.bottomOverflow).toBeLessThanOrEqual(1);
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    const code = page.locator('pre[aria-label="Generated JSX"]');
    await expect(code).toContainText('<Box as="kbd" aria-hidden="true"');
    await expect(code).toContainText('gap="0.5em"');
    await expect(code).not.toContainText('style={{');
    await expect(code).not.toContainText('onKeyDown');
    await expect(code).not.toContainText('aria-keyshortcuts');
  });
}
