import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose } from './choose';

const out = process.env.SAMBL_ARTIFACT_DIR;

async function audit(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

test('renders the default Button and its pointer states', async ({ page }) => {
  await page.goto('/actions/button');
  const playground = page.getByRole('region', { name: 'Playground' });
  for (const [axis, value] of [
    ['Size', '700'],
    ['Variant', 'primary'],
    ['Intent', 'brand'],
  ])
    await expect(playground.getByRole('combobox', { name: axis, exact: true })).toContainText(
      `${value} · default`,
    );
  const button = page.frameLocator('iframe').getByRole('button', { name: 'Save changes' });
  await expect(button).toBeVisible();
  await expect(button).toHaveClass(/button__root--size_700/);
  await expect(button).toHaveClass(/button__root--variant_primary/);
  await expect(button).toHaveClass(/button__root--intent_brand/);
  await expect(button).toHaveCSS('background-color', 'rgb(226, 74, 60)');
  await expect(button.locator('.button__content')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await audit(page);
  if (out) await page.screenshot({ path: `${out}/reference-button-normal.png` });
  await button.hover();
  await expect(button).toHaveCSS('background-color', 'rgb(253, 84, 68)');
  if (out) await page.screenshot({ path: `${out}/reference-button-hover.png` });
  await audit(page);
  await page.mouse.down();
  await expect(button).toHaveCSS('background-color', 'rgb(209, 68, 55)');
  await audit(page);
  await page.mouse.up();
});

test('shows a focus ring for keyboard input and announces a disabled Button', async ({ page }) => {
  await page.goto('/actions/button');
  const button = page.frameLocator('iframe').getByRole('button', { name: 'Save changes' });
  await expect(button).toBeVisible();
  await page.keyboard.press('Tab');
  await button.focus();
  await expect(button).toBeFocused();
  await expect(button.locator('.button__focus-ring')).toHaveCSS('border-top-width', '2px');
  await expect(button.locator('.button__focus-ring')).toHaveCSS('opacity', '1');
  await audit(page);
  await button.press('Space');
  await button.evaluate((element) => {
    if (element instanceof HTMLButtonElement) element.disabled = true;
  });
  await expect(button).toBeDisabled();
  await expect(button).not.toHaveCSS('background-color', 'rgb(226, 74, 60)');
  await audit(page);
});

test('a constrained Button truncates only its label and keeps both icons visible', async ({
  page,
}) => {
  await page.goto('/actions/button');
  await choose(page, 'Composition', 'icons-both');
  const button = page.frameLocator('iframe').getByRole('button', { name: 'Save changes' });
  const icons = button.locator('svg');
  const label = button.locator('.button__label');
  await expect(icons).toHaveCount(2);
  await button.evaluate((element) => {
    element.style.width = '156px';
  });
  await expect(label).toHaveCSS('text-overflow', 'ellipsis');
  await expect(label).toHaveCSS('overflow', 'hidden');
  await expect(label).toHaveCSS('white-space', 'nowrap');
  const truncated = () => label.evaluate((element) => element.scrollWidth > element.clientWidth);
  await expect.poll(truncated).toBe(true);
  await expect(button).toHaveAccessibleName('Save changes');
  const bounds = await button.evaluate((element) => {
    const content = element.querySelector('.button__content')?.getBoundingClientRect();
    const text = element.querySelector('.button__label')?.getBoundingClientRect();
    const [left, right] = Array.from(element.querySelectorAll('svg'), (svg) =>
      svg.getBoundingClientRect(),
    );
    if (!content || !text || !left || !right) throw new Error('Missing button parts');
    return {
      widths: [left.width, right.width],
      visible: content.left <= left.left && right.right <= content.right,
      separate: left.right <= text.left && text.right <= right.left,
    };
  });
  expect(bounds).toEqual({ widths: [24, 24], visible: true, separate: true });
  await button.evaluate((element) => element.style.removeProperty('width'));
  await expect.poll(truncated).toBe(false);
});
