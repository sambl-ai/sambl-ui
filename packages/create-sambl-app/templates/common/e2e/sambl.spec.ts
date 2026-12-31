import { expect, test } from '@playwright/test';

test.describe('Sambl on the first paint', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test('the starter ships styled controls in the server response on mobile', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    const action = page.getByRole('button', { name: 'Copy first command' });
    await expect(action).toBeVisible();
    await expect(action).toHaveAttribute('data-sambl-root', 'button');
    await expect(action).toHaveCSS('display', /^(?:inline-)?flex$/);
    await expect(action).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test('keyboard navigation shows the Sambl focus ring on the copy action', async ({ page }) => {
  await page.goto('/');
  const action = page.getByRole('button', { name: 'Copy first command' });
  await expect(action).toBeVisible();
  for (let index = 0; index < 12; index++) {
    await page.keyboard.press('Tab');
    if (await action.evaluate((button) => button.matches(':focus-visible'))) break;
  }
  await expect(action).toBeFocused();
  const ring = action.locator('.button__focus-ring');
  await expect(ring).toBeVisible();
  await expect(ring).toHaveCSS('opacity', '1');
  await expect(ring).toHaveCSS('border-style', 'solid');
  await expect(ring).not.toHaveCSS('border-width', '0px');
});
