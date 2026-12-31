import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

test('Dropdown opens from its trigger, selects an action, and restores focus', async ({ page }) => {
  await page.goto('/iframe.html?id=compositions-dropdown--playground&viewMode=story');
  const trigger = page.getByRole('button', { name: 'Open actions' });
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Open actions' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await menu.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(page.getByRole('status')).toHaveText('Selected: duplicate');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.press('ArrowDown');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(menu).toBeVisible();
  await expectNoA11yViolations(page, { include: '[data-scope="menu"]', message: 'Dropdown menu' });
});

test('Select trigger opens a real listbox and updates the native form value', async ({ page }) => {
  await page.goto('/iframe.html?id=compositions-select--playground&viewMode=story');
  const trigger = page.getByRole('combobox', { name: 'Choose an option' });
  await expect(trigger).toHaveText('Option one');
  await trigger.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await expectNoA11yViolations(page, {
    include: '[data-scope="select"]',
    message: 'Select listbox',
  });
  await page.getByRole('option', { name: 'Option two' }).click();
  await expect(trigger).toHaveText('Option two');
  await expect(page.locator('select[name="option"]')).toHaveValue('two');
  await expect(page.getByRole('listbox')).toBeHidden();
});
