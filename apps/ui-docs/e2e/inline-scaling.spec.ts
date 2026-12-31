import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose } from './choose';

test('InlineInput scales, wraps, and restores its size as text and space change', async ({
  page,
}) => {
  const resizeErrors: string[] = [];
  page.on('pageerror', (error) => {
    if (error.message.includes('ResizeObserver loop')) resizeErrors.push(error.message);
  });
  await page.goto('/fields/inline-input');
  await choose(page, 'Size', '600');
  const frame = page.frameLocator('iframe');
  const editor = frame.getByRole('textbox', { name: 'Amount' });
  await expect(editor).toHaveJSProperty('tagName', 'TEXTAREA');
  await editor.evaluate((node) => {
    const parent = node.closest('[data-sambl-inline-field]')?.parentElement;
    if (parent) parent.style.width = '120px';
  });
  await editor.fill('1');
  await expect(editor).toHaveCSS('--sambl-inline-scale', '1');
  const initialHeight = await editor.evaluate((node) => node.getBoundingClientRect().height);
  const ratio = () =>
    editor.evaluate((node) => {
      if (!node.parentElement) throw Error('Missing inline wrapper');
      return (
        Number.parseFloat(getComputedStyle(node).fontSize) /
        Number.parseFloat(getComputedStyle(node.parentElement).fontSize)
      );
    });
  await editor.fill('Typing a longer value');
  await expect.poll(ratio).toBeLessThan(1);
  expect(await ratio()).toBeGreaterThan(0.5);
  expect(await editor.evaluate((node) => node.parentElement?.clientHeight)).toBe(initialHeight);
  await editor.fill('Amount with long value 1234567890 and some further details');
  await expect.poll(ratio).toBeCloseTo(0.5);
  await choose(page, 'Size', '500');
  await expect.poll(ratio).toBeCloseTo(0.7);
  await choose(page, 'Size', '400');
  await expect.poll(ratio).toBe(1);
  await choose(page, 'Size', '600');
  await expect.poll(ratio).toBeCloseTo(0.5);
  await expect
    .poll(() => editor.evaluate((node) => node.getBoundingClientRect().height))
    .toBeGreaterThan(initialHeight);
  await editor.evaluate((node) => {
    const parent = node.closest('[data-sambl-inline-field]')?.parentElement;
    if (parent) parent.style.width = '680px';
  });
  await expect(editor).toHaveCSS('--sambl-inline-scale', '1');
  await editor.evaluate((node) => {
    const parent = node.closest('[data-sambl-inline-field]')?.parentElement;
    if (parent) parent.style.width = '120px';
  });
  await expect(editor).toHaveCSS('--sambl-inline-scale', '0.5');
  await editor.fill('2');
  await expect(editor).toHaveCSS('--sambl-inline-scale', '1');
  await expect
    .poll(() => editor.evaluate((node) => node.getBoundingClientRect().height))
    .toBeLessThanOrEqual(initialHeight);
  await editor.evaluate((node) => {
    const parent = node.closest('[data-sambl-inline-field]')?.parentElement;
    if (parent) parent.style.width = '320px';
  });
  await editor.fill('Medium width text');
  await expect(editor).toHaveCSS('--sambl-inline-scale', '1');
  await choose(page, 'Example', 'Without placeholder');
  const empty = frame.getByRole('textbox', { name: 'Project name' });
  await expect(empty).not.toHaveAttribute('placeholder');
  await empty.fill('New project');
  await expect(empty).toHaveValue('New project');
  await choose(page, 'Example', 'Unit');
  const unit = frame.getByRole('textbox', { name: 'Weight in kilograms' });
  await unit.fill('100');
  await expect(unit).toHaveValue('100');
  await expect.poll(() => unit.evaluate((node) => node.clientHeight)).toBe(initialHeight);
  await unit.press('ControlOrMeta+a');
  await unit.press('Backspace');
  await expect(unit).toHaveValue('');
  await expect(unit).toHaveAttribute('placeholder', '0');
  await expect(frame.locator('[data-sambl-inline-postfix]')).toHaveText('kg');
  await choose(page, 'Unit position', 'AddonStart');
  const prefix = frame.locator('[data-sambl-inline-prefix]');
  const postfix = frame.locator('[data-sambl-inline-postfix]');
  await expect(prefix).toHaveText('kg');
  await expect(postfix).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'AddonStart', exact: true }).press('Space');
  await expect(prefix).toHaveCount(1);
  await expect(prefix).toHaveText('kg');
  await unit.fill('100');
  await expect(unit).toHaveValue('100');
  await choose(page, 'Unit position', 'AddonEnd');
  await expect(postfix).toHaveText('kg');
  await expect(prefix).not.toHaveText('kg');
  await expect(unit).toHaveValue('100');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const code = page.locator('pre[aria-label="Generated JSX"]');
  await expect(code).toContainText("style: 'unit'");
  await expect(code).toContainText("unit: 'kilogram'");
  await expect(code).toContainText('symbolPlacement="end"');
  await expect(code).not.toContainText('as="textarea"');
  await expect(code).not.toContainText('>kg<');
  await choose(page, 'Example', 'Plain text');
  await expect(code).not.toContainText('symbolPlacement');
  await expect(code).not.toContainText('as="textarea"');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(editor).toBeVisible();
  const report = await new AxeBuilder({ page }).analyze();
  expect(report.violations.map((violation) => violation.id)).toEqual([]);
  expect(resizeErrors).toEqual([]);
});
