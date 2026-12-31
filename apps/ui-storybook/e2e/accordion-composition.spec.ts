import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

test('Accordion uses its trigger for pointer and keyboard disclosure', async ({ page }) => {
  await page.goto('/iframe.html?id=compositions-accordion--playground&viewMode=story');
  const trigger = page.getByRole('button', { name: 'Where do component styles come from?' });
  const content = page.getByText(
    'They come from the token contract and the active Sambl provider.',
  );
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(content).toBeHidden();
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(content).toBeVisible();
  await expectNoA11yViolations(page);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(content).toBeHidden();
  await page.keyboard.press('Space');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(content).toBeVisible();
  await expect(page.locator('[data-expanded]')).toHaveCount(0);
});

test('Input documents addons as part of usable input compositions', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-input--options&viewMode=story');
  const price = page.getByRole('textbox', { name: 'Price in dollars' });
  await expect(price.locator('xpath=ancestor::*[contains(@class,"input__root")]')).toContainText(
    '$',
  );
  await price.fill('12.50');
  await expect(price).toHaveValue('12.50');
  const filter = page.getByRole('textbox', { name: 'Filter items' });
  await filter.fill('tokens');
  await page.getByRole('button', { name: 'Clear filter' }).click();
  await expect(filter).toHaveValue('');
  await expect(filter).toBeFocused();
  await expectNoA11yViolations(page);
});
