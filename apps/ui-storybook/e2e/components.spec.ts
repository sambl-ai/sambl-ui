import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

const story = (id: string): string => `/iframe.html?id=${id}&viewMode=story`;

test('controlled selection responds to keyboard and has no detectable a11y issues', async ({
  page,
}) => {
  await page.goto(story('components-selection--controlled'));
  const checkbox = page.getByRole('checkbox', { name: 'Accept terms' });
  await checkbox.focus();
  await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
  await expect(page.getByText('Terms: yes')).toBeVisible();
  const switchControl = page.getByRole('switch', { name: 'Notifications' });
  await switchControl.focus();
  await page.keyboard.press('Space');
  await expect(switchControl).toBeChecked();
  await expectNoA11yViolations(page);
});

test('tabs use arrow keys and bottom sheet returns focus after Escape', async ({ page }) => {
  await page.goto(story('components-navigation--keyboard-patterns'));
  const first = page.getByRole('tab', { name: 'Overview' });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Details' })).toBeFocused();
  await expect(page.getByText('Details content')).toBeVisible();
  const accordionTrigger = page.getByRole('button', { name: /Where do tokens come from/ });
  await accordionTrigger.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByText('From a generated token contract and Panda configuration.'),
  ).toBeVisible();
  const selectTrigger = page.locator('[data-scope="select"][data-part="trigger"]');
  await selectTrigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Apple' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('option', { name: 'Apple' })).toBeHidden();

  await page.goto(story('components-feedback--bottom-sheet'));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const trigger = page.getByRole('button', { name: 'Open bottom sheet' });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Confirm action' })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Confirm action' })).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('catalog renders across viewports and themes', async ({ page }, testInfo) => {
  await page.goto(story('components-foundation--catalog'));
  for (const [name, width, height] of [
    ['mobile', 390, 844],
    ['desktop', 1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    const loadingButton = page.getByRole('button', { name: 'Loading' });
    const buttonBox = await loadingButton.boundingBox();
    const indicatorBox = await loadingButton.locator('.loader__indicator').boundingBox();
    expect(buttonBox).not.toBeNull();
    expect(indicatorBox).not.toBeNull();
    if (buttonBox && indicatorBox) {
      expect(indicatorBox.x).toBeGreaterThanOrEqual(buttonBox.x);
      expect(indicatorBox.y).toBeGreaterThanOrEqual(buttonBox.y);
      expect(indicatorBox.x + indicatorBox.width).toBeLessThanOrEqual(
        buttonBox.x + buttonBox.width,
      );
      expect(indicatorBox.y + indicatorBox.height).toBeLessThanOrEqual(
        buttonBox.y + buttonBox.height,
      );
    }
    await page.screenshot({ path: testInfo.outputPath(`catalog-${name}.png`), fullPage: true });
  }
  await page.goto(`${story('components-foundation--catalog')}&globals=theme:dark;platform:android`);
  await expect(page.locator('.story-canvas')).not.toHaveAttribute('data-theme');
  await expect(page.locator('.story-canvas')).not.toHaveAttribute('data-platform');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-platform', 'android');
  await expectNoA11yViolations(page);

  await page.goto(
    `${story('components-feedback--bottom-sheet')}&globals=theme:dark;platform:android`,
  );
  await page.getByRole('button', { name: 'Open bottom sheet' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm action' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(dialog.locator('xpath=ancestor::*[contains(@class,"story-canvas")]')).toHaveCount(0);
});

test('expanded compound family stories render their public parts', async ({ page }) => {
  await page.goto(story('components-compositions--navigation-and-lists'));
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Examples' })).toBeVisible();

  await page.goto(story('components-actions--compound-actions'));
  await expect(page.getByRole('button', { name: 'Create' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible();

  await page.goto(story('compositions-field-examples--field-families'));
  await expect(page.getByRole('textbox', { name: 'Phone' })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'password');
  await expect(page.getByRole('searchbox', { name: 'Search' })).toBeVisible();

  await page.goto(story('components-content-and-notifications--markdown-and-custom-select'));
  await expect(page.getByRole('heading', { name: 'Markdown recipe' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Delivery' })).toBeVisible();

  await page.goto(story('components-content-and-notifications--toast-and-snackbar'));
  await page.getByRole('button', { name: 'Show toast' }).click();
  await expect(page.getByText('Changes saved')).toBeVisible();
  await page.getByRole('button', { name: 'Show snackbar' }).click();
  await expect(page.getByText('Changes can sync again.')).toBeVisible();
});
