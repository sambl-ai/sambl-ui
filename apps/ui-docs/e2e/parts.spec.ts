import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose, openPlayground } from './choose';
import { componentRoute } from './reference-routes';

const flag = (page: Page, name: string) =>
  page.getByRole('checkbox', { name, exact: true }).press('Space');
const code = (page: Page) => page.getByRole('button', { name: 'Code', exact: true }).click();
const audit = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
};
test('Button balances only paired Icon and Label on the opposite edge', async ({ page }) => {
  await page.goto('/actions/button');
  const button = page.frameLocator('iframe').getByRole('button');
  const spaces = button.locator(':scope > .button__compensation');
  const insets = () =>
    button.locator('.button__content').evaluate((el) => {
      const root = el.parentElement?.getBoundingClientRect();
      const content = el.getBoundingClientRect();
      return root && [Math.round(content.left - root.left), Math.round(root.right - content.right)];
    });
  await choose(page, 'Size', '600');
  await expect(button).toHaveAccessibleName('Save changes');
  await expect(spaces).toHaveCount(0);
  await expect.poll(insets).toEqual([16, 16]);
  for (const [option, sides, edges] of [
    ['icon-start', ['end'], [16, 24]],
    ['icon-end', ['start'], [24, 16]],
    ['icons-both', ['start', 'end'], [24, 24]],
  ] as const) {
    await choose(page, 'Composition', option);
    await expect
      .poll(() =>
        spaces.evaluateAll((nodes) =>
          nodes.map((el) => el.getAttribute('data-sambl-compensation')),
        ),
      )
      .toEqual(sides);
    await expect(button.locator('.button__label')).toHaveText('Save changes');
    await expect.poll(insets).toEqual(edges);
  }
  for (const [size, width, bottom] of [
    ['150', '3px', '1px'],
    ['700', '8px', '0px'],
  ]) {
    await choose(page, 'Size', size);
    await expect(spaces.first()).toHaveCSS('width', width);
    await expect(spaces.last()).toHaveCSS('width', width);
    await expect(button.locator('.button__label')).toHaveCSS('padding-bottom', bottom);
  }
  await flag(page, 'Loading');
  await expect(spaces).toHaveCount(0);
  await flag(page, 'Loading');
  await expect(spaces).toHaveCount(2);
  await choose(page, 'Size', '600');
  await choose(page, 'Composition', 'Text');
  await flag(page, 'Icon');
  await expect(button).toHaveAccessibleName('Add project');
  await expect(spaces).toHaveCount(0);
  await expect.poll(insets).toEqual([16, 16]);
});

for (const family of ['button', 'flex-button']) {
  test(`${family} composes ordered icons, presets and a named loading action`, async ({ page }) => {
    await page.goto(`${componentRoute(family)}`);
    const frame = page.frameLocator('iframe');
    const button = frame.getByRole('button');
    await choose(page, 'Composition', 'icons-both');
    await expect(button.locator('svg')).toHaveCount(2);
    const graphics = button.locator(`.${family}__content > svg.${family}__icon`);
    const dimensions = () =>
      graphics.evaluateAll((icons) =>
        icons.map((icon) => {
          const { width, height } = icon.getBoundingClientRect();
          return [width, height];
        }),
      );
    await choose(page, 'Size', family === 'button' ? '700' : '600');
    const large = [24, 24];
    await expect.poll(dimensions).toEqual([large, large]);
    await choose(page, 'Size', '300');
    const small = [16, 16];
    await expect.poll(dimensions).toEqual([small, small]);
    if (family === 'button') {
      await expect(button.locator('.button__content')).toHaveCount(1);
      await expect(button.locator('.button__content > .button__label')).toHaveText('Save changes');
    }
    const textPart = family === 'button' ? 'Label' : 'Content';
    await choose(page, `${textPart} preset`, 'display.500.accent');
    await expect(button.locator(`.${family}__${textPart.toLowerCase()}`)).toHaveCSS(
      'font-size',
      '32px',
    );
    await expect.poll(dimensions).toEqual([small, small]);
    // The recipe uses direct dimensions, independent of em units on the SVG.
    await graphics.first().evaluate((svg) => {
      svg.style.fontSize = '40px';
    });
    await expect.poll(dimensions).toEqual([small, small]);
    await choose(page, 'Composition', 'shortcut');
    await expect(button.locator('kbd')).toHaveText('⌘S');
    await choose(page, 'Composition', 'Text');
    await flag(page, 'Icon');
    await expect(button).toHaveAccessibleName('Add project');
    await expect(button.locator('svg')).toHaveCount(1);
    await expect(button.locator('kbd')).toHaveCount(0);
    await choose(page, 'Size', '600');
    await expect(button).toHaveCSS('cursor', 'pointer');
    await flag(page, 'Disabled');
    await expect(button).toBeDisabled();
    await expect(button).not.toHaveAttribute('aria-busy', 'true');
    await expect(button).toHaveCSS('cursor', 'default');
    await expect(button.locator('svg')).toHaveCSS('cursor', 'default');
    await flag(page, 'Disabled');
    await expect(button).toBeEnabled();
    await expect(button).toHaveCSS('cursor', 'pointer');
    await flag(page, 'Loading');
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toHaveCSS('cursor', 'default');
    expect(
      await button
        .locator('*')
        .evaluateAll((nodes) => nodes.every((node) => getComputedStyle(node).cursor === 'default')),
    ).toBe(true);
    await code(page);
    await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText(
      /Root size="600" loading aria-label/,
    );
    await expect(page.locator('.ui-code-view')).toContainText('--prop loading=true');
  });
}
test('shows a single radio, a column, and a replacement for the default marker', async ({
  page,
}) => {
  await page.goto('/selection/radio');
  const f = page.frameLocator('iframe');
  const marker = f.locator('svg.radio__icon');
  await expect(marker.locator('circle')).toHaveCount(1);
  await expect(marker.locator('svg')).toHaveCount(0);
  await f.getByRole('radio').first().press('ArrowRight');
  await expect(f.getByRole('radio').last()).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Example' })).toContainText('Row direction');
  await expect(page.getByRole('checkbox', { name: 'Item disabled' })).toHaveCount(0);
  await choose(page, 'Example', 'Item disabled');
  await expect(f.getByRole('radio', { name: 'Monthly' })).toBeEnabled();
  await expect(f.getByRole('radio', { name: 'Yearly' })).toBeDisabled();
  await choose(page, 'Example', 'Single');
  await expect(f.getByRole('radio')).toHaveCount(1);
  await choose(page, 'Example', 'Column direction');
  await expect(f.getByRole('radiogroup')).toHaveCSS('flex-direction', 'column');
  await choose(page, 'Example', 'Custom indicator');
  await expect(f.locator('svg.radio__icon')).toHaveCount(1);
  await expect(marker.locator('circle, svg')).toHaveCount(0);
  await expect(marker).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await audit(page);
});
test('pointer and keyboard focus on portalled lists are distinct', async ({ page }) => {
  for (const family of ['dropdown', 'select']) {
    await page.goto(`${componentRoute(family)}`);
    const f = page.frameLocator('iframe');
    const trigger = f.getByRole(family === 'select' ? 'combobox' : 'button');
    await trigger.click();
    const list = f.locator('[data-part="content"]').first();
    await expect(list).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('ArrowDown');
    await expect(list).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }
});
test('keeps an arrow, a numeric delay and a vertical fallback at the very edge', async ({
  page,
}) => {
  await openPlayground(page, '/overlays/tooltip');
  const delay = page.getByLabel('Open delay (ms)');
  await delay.fill('0');
  await flag(page, 'Arrow');
  const f = page.frameLocator('iframe');
  const trigger = f.getByRole('button');
  for (const side of ['right-start', 'left-start', 'right-end', 'left-end']) {
    await choose(page, 'Placement', side);
    await expect(f.locator('[data-part="trigger"]')).toBeVisible();
    await trigger.evaluate((el, edge) => {
      el.style.position = 'fixed';
      el.style.top = '45%';
      el.style.setProperty(edge, '2px');
    }, side.split('-')[0]);
    await trigger.hover();
    await expect(f.getByRole('tooltip')).toHaveAttribute(
      'data-placement',
      side.endsWith('start') ? /^top/ : /^bottom/,
    );
    await expect(f.locator('[data-part="arrow-tip"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.mouse.move(0, 0);
  }
  await code(page);
  const source = page.locator('pre[aria-label="Generated JSX"]');
  await expect(source).toContainText('openDelay={0}');
  await expect(source).toContainText('Tooltip.ArrowTip');
  await delay.fill('725');
  await expect(source).toContainText('openDelay={725}');
  await delay.fill('');
  await expect(source).not.toContainText('openDelay=');
});
