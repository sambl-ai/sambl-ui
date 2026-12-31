import { expect, type Page } from '@playwright/test';

// SSR can paint native controls before React has attached their keyboard handlers.
export async function openPlayground(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('.ui-playground-grid:not([inert])')).toBeVisible();
}

export async function choose(page: Page, name: string, value: string) {
  const trigger = page.getByRole('combobox', { name, exact: true });
  await trigger.click();
  await page.getByRole('option', { name: value, exact: true }).click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
}
