import { expect, test } from '@playwright/test';
import { choose } from './choose';
import { componentRoute } from './reference-routes';

const preview = (page: import('@playwright/test').Page) => page.frameLocator('iframe');
const toggle = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('checkbox', { name, exact: true }).press('Space');

for (const name of ['input', 'inline-input', 'textarea']) {
  test(`shows the remaining mask only when enabled on ${name}`, async ({ page }) => {
    await page.goto(`${componentRoute(name)}`);
    await choose(page, 'Example', name === 'textarea' ? 'Masked' : 'masked');
    const frame = preview(page);
    const editor = frame.getByRole('textbox', { name: 'Access code' });
    const guide = frame.locator('[data-sambl-mask-guide]');
    const hint = guide.locator('[data-sambl-mask-hint]');
    await expect(guide).toHaveCount(0);
    await expect(editor).toHaveAttribute('placeholder', 'AA-9999');
    await toggle(page, 'ClearTrigger');
    await toggle(page, 'Show mask');
    await expect(guide).toHaveCount(0);
    await editor.fill('AB');
    await expect(editor).toHaveValue('AB');
    await expect(guide).toBeVisible();
    await expect(hint).toHaveText('-9999');
    await expect(guide).toHaveAttribute('aria-hidden', 'true');
    await expect(guide).toHaveCSS('pointer-events', 'none');
    const offsets = await guide.evaluate((node) => {
      const input = node.parentElement?.querySelector('input, textarea');
      const suffix = node.querySelector('[data-sambl-mask-hint]');
      const prefix = suffix?.previousElementSibling;
      if (!input || !prefix || !suffix) throw new Error('Missing mask geometry');
      const text = getComputedStyle(input);
      const start =
        input.getBoundingClientRect().left +
        Number.parseFloat(text.paddingLeft) +
        Number.parseFloat(text.borderLeftWidth);
      return {
        inset: prefix.getBoundingClientRect().left - start,
        gap: suffix.getBoundingClientRect().left - prefix.getBoundingClientRect().right,
        color: getComputedStyle(suffix).color,
        valueColor: text.color,
      };
    });
    expect(Math.abs(offsets.inset)).toBeLessThan(1);
    expect(Math.abs(offsets.gap)).toBeLessThan(1);
    expect(offsets.color).not.toBe(offsets.valueColor);
    await toggle(page, 'Show mask');
    await expect(guide).toHaveCount(0);
    await expect(editor).toHaveValue('AB');
    await toggle(page, 'Show mask');
    await expect(hint).toHaveText('-9999');
    await editor.fill('AB1234');
    await expect(editor).toHaveValue('AB-1234');
    await expect(guide).toHaveCount(0);
    await frame.getByRole('button', { name: 'Clear input' }).click();
    await expect(editor).toHaveValue('');
    await expect(editor).toBeFocused();
    await expect(guide).toHaveCount(0);
    await expect(editor).toHaveAttribute('placeholder', 'AA-9999');
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText('showMask');
  });
}

test('reserves space for the guide while preserving native alignment and direction', async ({
  page,
}) => {
  await page.goto('/fields/input');
  await choose(page, 'Example', 'masked');
  await toggle(page, 'Show mask');
  const frame = preview(page);
  const editor = frame.getByRole('textbox', { name: 'Access code' });
  for (const [textAlign, direction] of [
    ['center', 'ltr'],
    ['right', 'ltr'],
    ['right', 'rtl'],
    ['end', 'rtl'],
  ]) {
    await editor.evaluate(
      (node, alignment) => {
        Object.assign(node.style, alignment);
      },
      { textAlign, direction },
    );
    await editor.fill('AB');
    await expect(editor).toHaveCSS('text-align', textAlign);
    await expect(editor).toHaveCSS('direction', direction);
    const geometry = await editor.evaluate((node) => {
      const hint = node.parentElement?.querySelector('[data-sambl-mask-hint]');
      const prefix = hint?.previousElementSibling;
      if (!hint || !prefix) throw new Error('Missing guide');
      const rect = node.getBoundingClientRect();
      const bounds = prefix.getBoundingClientRect();
      const styles = getComputedStyle(node);
      const left = rect.left + Number.parseFloat(styles.paddingLeft);
      const right = rect.right - Number.parseFloat(styles.paddingRight);
      const center = styles.textAlign === 'center';
      const alignRight = styles.textAlign === 'right';
      const valueLeft = center
        ? (left + right - bounds.width) / 2
        : alignRight
          ? right - bounds.width
          : left;
      const suffix = hint.getBoundingClientRect();
      const gap =
        styles.direction === 'rtl' ? bounds.left - suffix.right : suffix.left - bounds.right;
      return { offset: bounds.left - valueLeft, gap };
    });
    expect(Math.abs(geometry.offset)).toBeLessThan(1);
    expect(Math.abs(geometry.gap)).toBeLessThan(1);
    await editor.fill('AB1234');
    await expect(editor).toHaveCSS('padding-inline-end', '0px');
    await expect(editor).toHaveCSS('direction', direction);
  }
});
