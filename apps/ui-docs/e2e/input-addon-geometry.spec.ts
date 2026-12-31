import { expect, test } from '@playwright/test';
import { choose } from './choose';

for (const component of ['input', 'textarea'] as const) {
  test(`${component} keeps generated and explicit unit addons in the root flex row`, async ({
    page,
  }) => {
    await page.goto(`/fields/${component}`);
    await choose(page, 'Example', 'Unit');
    const frame = page.frameLocator('iframe');
    const root = frame.locator(`[data-sambl-root="${component}"]`);
    const editor = root.locator(component);

    for (const side of ['start', 'end'] as const) {
      await choose(page, 'Unit position', side === 'start' ? 'AddonStart' : 'AddonEnd');
      const addon = root.locator(`[data-sambl-addon="${side}"]`);
      await expect(addon).toBeVisible();
      const automatic = await addon.evaluate((element) =>
        element.hasAttribute('data-sambl-auto-unit'),
      );
      expect(automatic).toBe(true);

      for (const explicit of [false, true]) {
        if (explicit)
          await page
            .getByRole('checkbox', { name: side === 'start' ? 'AddonStart' : 'AddonEnd' })
            .press('Space');
        await expect(addon).toBeVisible();
        const measurement = await root.evaluate((element, position) => {
          const control = element.querySelector('input, textarea');
          const affix = element.querySelector(`[data-sambl-addon="${position}"]`);
          if (!control || !affix) return null;
          const controlBox = control.getBoundingClientRect();
          const affixBox = affix.getBoundingClientRect();
          const gap = Number.parseFloat(getComputedStyle(element).columnGap);
          return {
            direct: control.parentElement === element && affix.parentElement === element,
            spacing:
              position === 'start'
                ? controlBox.left - affixBox.right
                : affixBox.left - controlBox.right,
            gap,
          };
        }, side);
        expect(measurement?.direct).toBe(true);
        expect(measurement?.gap).toBeGreaterThan(0);
        expect(measurement?.spacing).toBeGreaterThan(0);
        expect(Math.abs((measurement?.spacing ?? 0) - (measurement?.gap ?? 0))).toBeLessThan(1);
      }
      await page
        .getByRole('checkbox', { name: side === 'start' ? 'AddonStart' : 'AddonEnd' })
        .press('Space');
    }
    await expect(editor).toBeVisible();
  });
}

test('Input addons stay centered with text, icons and buttons at each size', async ({ page }) => {
  await page.goto('/fields/input');
  const frame = page.frameLocator('iframe');
  // Keyboard events bypass actionability checks on an inert, pre-rendered control.
  await expect(page.locator('.ui-playground-grid')).not.toHaveAttribute('inert');
  for (const part of ['AddonStart', 'AddonEnd']) {
    const checkbox = page.getByRole('checkbox', { name: part, exact: true });
    await checkbox.press('Space');
    await expect(checkbox).toBeChecked();
  }
  const root = frame.locator('[data-sambl-root="input"]');
  for (const size of ['400', '500', '600']) {
    await choose(page, 'Size', size);
    await expect(root).toHaveClass(new RegExp(`--size_${size}( |$)`));
    for (const child of ['text', 'icon', 'button']) {
      const measurement = await root.evaluate((element, kind) => {
        const addons = Array.from(element.querySelectorAll<HTMLElement>('[data-sambl-addon]'));
        const originals = addons.map((addon) => addon.innerHTML);
        for (const addon of addons) {
          if (kind === 'icon')
            addon.innerHTML =
              '<svg width="1em" height="1em" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg>';
          if (kind === 'button') addon.innerHTML = '<button type="button">unit</button>';
        }
        const rootBox = element.getBoundingClientRect();
        const centers = addons.map((addon) => {
          const box = addon.getBoundingClientRect();
          return Math.abs(box.top + box.height / 2 - (rootBox.top + rootBox.height / 2));
        });
        addons.forEach((addon, index) => {
          addon.innerHTML = originals[index];
        });
        return { height: rootBox.height, centers };
      }, child);
      expect(measurement.height).toBeGreaterThan(0);
      expect(measurement.centers).toHaveLength(2);
      for (const distance of measurement.centers) expect(distance).toBeLessThanOrEqual(1);
    }
  }
});
