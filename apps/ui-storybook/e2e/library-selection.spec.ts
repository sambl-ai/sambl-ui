import { expect, test } from '@playwright/test';

test('Segmented Control runtime sizes render readable groups', async ({ page }) => {
  await page.goto('/iframe.html?id=compositions-segmented-control--all-variants&viewMode=story');
  const cases = page.locator('[data-variant]');
  await expect(cases).toHaveCount(4);
  for (const size of ['700', '600', '500', '400']) {
    const group = page.locator(`[data-variant="Size: ${size}"] .segmented-control__root`);
    await expect(group.getByRole('radio')).toHaveCount(2);
    await expect(group).toBeVisible();
  }
});

test('Segmented Control selects the next item with the Right arrow', async ({ page }) => {
  await page.goto('/iframe.html?id=compositions-segmented-control--playground&viewMode=story');
  const group = page.getByRole('radiogroup', { name: 'Options' });
  await expect(group).toHaveAttribute('data-orientation', 'horizontal');
  const first = group.getByRole('radio', { name: 'Option 1' });
  const second = group.getByRole('radio', { name: 'Option 2' });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(second).toBeChecked();
  await expect(first).not.toBeChecked();
});
