import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose } from './choose';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const flag = async (page: Page, name: string) => {
  await expect(page.locator('.ui-playground-grid')).not.toHaveAttribute('inert');
  await page.getByRole('checkbox', { name, exact: true }).press('Space');
};
const jsx = (page: Page) => page.locator('.ui-code-view code').last();
const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
};
test('compares real sizes and axes in a grid and restores a single selection unless edited', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto('/actions/button');
  await choose(page, 'Size', '400');
  await press(page, 'Compare');
  const f = page.frameLocator('iframe');
  const cards = f.locator('.ui-comparison-cell');
  await expect(cards).toHaveCount(8);
  await expect(page.getByRole('combobox', { name: 'Size', exact: true })).toHaveCount(0);
  const coords = await cards.evaluateAll((nodes) =>
    nodes.map((node) => [node.getBoundingClientRect().x, node.getBoundingClientRect().y]),
  );
  expect(coords[0][1]).toEqual(coords[2][1]);
  expect(coords[0][0]).toBeLessThan(coords[2][0]);
  await flag(page, 'All intent values');
  await expect(cards).toHaveCount(32);
  await expect(page.getByRole('combobox', { name: 'Intent', exact: true })).toHaveCount(0);
  await choose(page, 'Variant', 'secondary');
  await expect(cards.locator('.button__root--variant_secondary')).toHaveCount(32);
  await press(page, 'Code');
  await expect(jsx(page)).toContainText('size="400"');
  await expect(jsx(page)).toContainText('variant="secondary"');
  await press(page, 'Compare');
  await f.getByRole('button', { name: 'Edit Size 600 · Intent brand' }).click();
  await press(page, 'Code');
  await expect(jsx(page)).toContainText('size="600"');
  await expect(jsx(page)).toContainText('intent="brand"');
  await press(page, 'Compare');
  await page.setViewportSize({ width: 375, height: 820 });
  await expect(cards.last()).toBeVisible();
  await audit(page);
});
test('Button Compare keeps icons and text inside every size without horizontal scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto('/actions/button');
  await choose(page, 'Composition', 'icon-start');
  await press(page, 'Compare');
  const frame = page.frameLocator('iframe');
  const cards = frame.locator('.ui-comparison-cell');
  await expect(cards).toHaveCount(8);
  for (const composition of ['icon-start', 'icons-both']) {
    if (composition === 'icons-both') await choose(page, 'Composition', composition);
    const contents = cards.locator('.ui-example .button__content');
    await expect(contents.locator('svg.button__icon')).toHaveCount(
      composition === 'icon-start' ? 8 : 16,
    );
    const clipped = await cards.evaluateAll(async (cells) => {
      await document.fonts.ready;
      return cells.flatMap((cell) => {
        const content = cell.querySelector('.ui-example .button__content');
        const label = content?.querySelector('.button__label');
        if (!content || !label) throw new Error('Missing example button or label');
        const text = document.createRange();
        text.selectNodeContents(label);
        const bounds = content.getBoundingClientRect();
        const icons = [...content.querySelectorAll('svg')].map((icon) =>
          icon.getBoundingClientRect(),
        );
        const parts = [text.getBoundingClientRect(), ...icons];
        const left = bounds.left - Math.min(...parts.map((part) => part.left));
        const right = Math.max(...parts.map((part) => part.right)) - bounds.right;
        const overflow = cell.scrollWidth - cell.clientWidth;
        return Math.max(left, right, overflow) > 0.5
          ? [{ size: cell.getAttribute('aria-label'), left, right, overflow }]
          : [];
      });
    });
    expect.soft(clipped, composition).toEqual([]);
    expect
      .soft(await frame.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBe(0);
  }
});
test('compares independently selected chips with an explicit per-item override', async ({
  page,
}) => {
  await page.goto('/selection/chips');
  const f = page.frameLocator('iframe');
  const design = f.getByRole('radio', { name: 'Design' });
  const code = f.getByRole('radio', { name: 'Code' });
  await expect(design).toBeChecked();
  await choose(page, 'Intent', 'neutral');
  await expect(design).toHaveClass(/intent_neutral/);
  await choose(page, 'Example', 'Intent override');
  await expect(design).toHaveClass(/intent_brand/);
  await expect(code).toHaveClass(/intent_neutral/);
  await press(page, 'Compare');
  await expect(design).toHaveCount(6);
  await code.first().click();
  await expect(design.nth(1)).toBeChecked();
  await flag(page, 'All intent values');
  await expect(design).toHaveCount(12);
  await expect(
    f.locator('[data-sambl-root="chip"][id$=":design"][class*="intent_brand"]'),
  ).toHaveCount(12);
  await press(page, 'Preview');
  await press(page, 'Code');
  await expect(jsx(page)).toContainText('intent="neutral"');
  await expect(jsx(page)).toContainText('intent="brand"');
  await press(page, 'Preview');
  await expect(page.getByRole('checkbox', { name: 'Disable Design' })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: /override/ })).toHaveCount(0);
  await choose(page, 'Example', 'One Chip Disabled');
  await expect(design).toBeDisabled();
  await expect(code).toBeEnabled();
  await press(page, 'Code');
  await expect(jsx(page)).toContainText('value="design" disabled');
  await expect(jsx(page)).not.toContainText('intent="brand"');
  await audit(page);
});
test('public states change the native control, accessibility tree and generated code', async ({
  page,
}) => {
  await page.goto('/actions/button');
  const f = page.frameLocator('iframe');
  const button = f.getByRole('button');
  await flag(page, 'Disabled');
  await expect(button).toBeDisabled();
  await flag(page, 'Disabled');
  await expect(button).toBeEnabled();
  await flag(page, 'Loading');
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await expect(button).toBeDisabled();
  await press(page, 'Code');
  await expect(jsx(page)).toContainText('loading');
  await page.goto('/fields/input');
  const input = f.getByRole('textbox');
  await flag(page, 'Invalid');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await flag(page, 'Read only');
  await expect(input).not.toBeEditable();
  await flag(page, 'Disabled');
  await expect(input).toBeDisabled();
  await press(page, 'Code');
  await expect(jsx(page)).toContainText('readOnly');
  await expect(jsx(page)).toContainText('invalid');
  await press(page, 'Preview');
  for (const key of ['Invalid', 'Disabled', 'Read only']) await flag(page, key);
  await expect(input).toBeEditable();
  await expect(input).not.toHaveAttribute('aria-invalid', 'true');
  await audit(page);
});
test('uses visible caller labels and real native keyboard selection', async ({ page }) => {
  const frame = page.frameLocator('iframe');
  await page.goto('/selection/checkbox');
  const box = frame.getByRole('checkbox', { name: 'Send email updates' });
  await frame.getByText('Send email updates').click();
  await expect(box).not.toBeChecked();
  await box.press('Space');
  await expect(box).toBeChecked();
  await page.goto('/selection/radio');
  await frame.getByText('Yearly').click();
  await expect(frame.getByRole('radio', { name: 'Yearly' })).toBeChecked();
  await frame.getByRole('radio', { name: 'Yearly' }).press('ArrowLeft');
  await expect(frame.getByRole('radio', { name: 'Monthly' })).toBeChecked();
  await audit(page);
});

test('preserves the height of each chip when the group and item have different sizes', async ({
  page,
}) => {
  await page.goto('/selection/chips');
  const f = page.frameLocator('iframe');
  await choose(page, 'Size', '600');
  await choose(page, 'Example', 'Size override');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await press(page, 'Dark theme');
    for (const layout of ['wrap', 'single-row']) {
      await choose(page, 'Layout', layout);
      const small = f.getByRole('radio', { name: 'Design' });
      const large = f.getByRole('radio', { name: 'Code' });
      await expect(small).toHaveCSS('height', '32px');
      await expect(large).toHaveCSS('height', '56px');
      const midpoints = await f.getByRole('radio').evaluateAll((buttons) =>
        buttons.map((el) => {
          const box = el.getBoundingClientRect();
          return box.y + box.height / 2;
        }),
      );
      expect(midpoints[0]).toEqual(midpoints[1]);
    }
  }
});

for (const theme of ['light', 'dark']) {
  test(`Chips use group intent, item intent and explicit theme colors in ${theme}`, async ({
    page,
  }) => {
    await page.goto('/selection/chips');
    if (theme === 'dark') await press(page, 'Dark theme');
    const f = page.frameLocator('iframe');
    const design = f.getByRole('radio', { name: 'Design' });
    const code = f.getByRole('radio', { name: 'Code' });
    const brand = theme === 'light' ? 'rgb(226, 74, 60)' : 'rgb(183, 58, 47)';
    const neutral = theme === 'light' ? 'rgb(42, 45, 47)' : 'rgb(204, 208, 210)';
    await expect(design).toHaveCSS('background-color', brand);
    await choose(page, 'Intent', 'neutral');
    await expect(design).toHaveCSS('background-color', neutral);
    await choose(page, 'Example', 'Intent override');
    await expect(design).toHaveCSS('background-color', brand);
    await code.click();
    await expect(code).toBeChecked();
    await page.mouse.move(0, 0);
    await expect(code).toHaveCSS('background-color', neutral);
    await choose(page, 'Example', 'Custom background');
    for (const layout of ['single-row', 'wrap']) {
      await choose(page, 'Layout', layout);
      await expect(f.locator('.chips__items')).toHaveCSS(
        'flex-wrap',
        layout === 'wrap' ? 'wrap' : 'nowrap',
      );
      await expect(design).toBeChecked();
      await expect(design).toHaveCSS('background-color', 'rgb(58, 188, 58)');
    }
    await audit(page);
    await press(page, 'Code');
    for (const text of [
      'intent="neutral"',
      'backgroundColor="colors.background.absinthe-high"',
      'layout="wrap"',
    ])
      await expect(jsx(page)).toContainText(text);
  });
}
