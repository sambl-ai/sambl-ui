import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

const story = (name: string): string =>
  `/iframe.html?id=primitives-input-number-formats--${name}&viewMode=story`;

test('unit selection updates the localized addon without adding a visual mask', async ({
  page,
}) => {
  await page.goto(story('unit-and-currency'));
  const unit = page.getByRole('combobox', { name: 'Unit' });
  const storage = page.getByRole('textbox', { name: 'Storage' });
  await expect(storage).toHaveValue('1,536');
  await expect(storage.locator('..')).toContainText('kB');
  await unit.selectOption('meter');
  await expect(storage).toHaveValue('1,536');
  await expect(storage.locator('..')).toContainText('m');
  await expect(storage.locator('..')).not.toContainText('kB');
  await expect(page.getByText('00.00', { exact: true })).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test('currency input preserves an unfinished locale decimal while focused', async ({ page }) => {
  await page.goto(story('unit-and-currency'));
  const price = page.getByRole('textbox', { name: 'Price', exact: true });
  await expect(price).toHaveValue('1.234,50');
  await expect(price.locator('..')).toContainText('€');
  await price.focus();
  await price.fill('1,');
  await expect(price).toHaveValue('1,');
  await price.fill('1,2');
  await expect(price).toHaveValue('1,2');
  await page.getByRole('combobox', { name: 'Unit' }).focus();
  await expect(price).toHaveValue('1,20');
  await expect(price.locator('..')).toContainText('€');
});

test('inline currency wraps in a native textarea and the pattern editor formats dates', async ({
  page,
}) => {
  await page.goto(story('unit-and-currency'));
  const inlinePrice = page.getByRole('textbox', { name: 'Price in US dollars' });
  await expect(inlinePrice).toHaveValue('1,234.50');
  await expect(inlinePrice.locator('..')).toContainText('$');
  await expect(inlinePrice).toHaveJSProperty('tagName', 'TEXTAREA');
  await inlinePrice.focus();
  await inlinePrice.fill('12.5');
  await inlinePrice.blur();
  await expect(inlinePrice).toHaveValue('12.50');

  await page.goto(story('decimal-and-pattern'));
  const date = page.getByRole('textbox', { name: 'Date' });
  await date.fill('12092026');
  await expect(date).toHaveValue('12/09/2026');
  await expect(date.locator('..')).not.toContainText('00.00');
  await expectNoA11yViolations(page);
});

test('controlled pattern formats each keyboard edit inside a field', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-input-mask--controlled&viewMode=story');
  const code = page.getByRole('textbox', { name: 'Access code' });
  await code.pressSequentially('123456');
  await expect(code).toHaveValue('123-456');
  await code.press('Backspace');
  await expect(code).toHaveValue('123-45');
  const clear = page.getByRole('button', { name: 'Clear input' });
  await clear.click();
  await expect(code).toHaveValue('');
  await expect(code).toBeFocused();
  await expect(clear).toHaveCount(0);
  await code.pressSequentially('654321');
  await expect(code).toHaveValue('654-321');
  await expect(clear).toBeVisible();
  await expectNoA11yViolations(page);
});

test('mixed pattern accepts Unicode letters, rejects invalid pasted characters, and stays editable', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=primitives-input-mask--date-and-code&viewMode=story');
  const code = page.getByRole('textbox', { name: 'Code' });
  await code.fill('АБ1x234');
  await expect(code).toHaveValue('АБ-1234');
  await code.fill('АБ-1294');
  await expect(code).toHaveValue('АБ-1294');
  await expectNoA11yViolations(page);
});
