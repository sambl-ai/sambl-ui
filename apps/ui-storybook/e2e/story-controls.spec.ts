import { expect, test } from '@playwright/test';

test('Playground accepts runtime contract prop names and values', async ({ page }) => {
  await page.goto(
    '/iframe.html?id=primitives-button--playground&viewMode=story&args=size:100;variant:secondary;intent:neutral',
  );
  const button = page.getByRole('button', { name: 'Label' });
  await expect(button).toHaveClass(/button__root--size_100/);
  await expect(button).toHaveClass(/button__root--variant_secondary/);
  await expect(button).toHaveClass(/button__root--intent_neutral/);
  await page.goto('/iframe.html?id=compositions-cell--playground&viewMode=story&args=size:md');
  await expect(page.locator('.shared-cell__root').first()).toHaveClass(
    /shared-cell__root--size_md/,
  );
  await page.goto(
    '/iframe.html?id=primitives-semantic-text--playground&viewMode=story&args=variant:paragraph-s',
  );
  await expect(page.locator('[data-sambl-root="semantic-text"]')).toHaveClass(
    /semantic-text__root--variant_paragraph-s/,
  );
});

test('preview-only args cannot fabricate interaction state', async ({ page }) => {
  await page.goto(
    '/iframe.html?id=primitives-input--playground&viewMode=story&args=size:400;previewState:Focus;previewIsFilled:True',
  );
  const input = page.getByRole('textbox', { name: 'Input' });
  await expect(page.locator('.input__root')).not.toHaveAttribute('data-focus', '');
  await expect(input).toHaveValue('');
  await input.focus();
  await expect(input).toBeFocused();
  await expect(page.locator('.input__root')).not.toHaveAttribute('isFilled');
  await expect(page.locator('.input__root')).not.toHaveAttribute('state');
});
