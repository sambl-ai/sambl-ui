import { expect, test } from '@playwright/test';

// Measurements from Figma nodes 278:2, 379:657, 478:629 and 495:666.
// These are independent design expectations, not values read back from generated CSS.
// Switch insets and palette aliases follow the approved 2026-10-20 Kit handoff.
test('reference controls retain the Figma geometry, typography and selected visuals', async ({
  page,
}, testInfo) => {
  await page.goto(
    '/iframe.html?id=figma-reference-components--references&viewMode=story&globals=theme:light;platform:web',
  );
  await page.evaluate(() => document.fonts.ready);
  const button = page.getByRole('button', { name: 'Label', exact: true });
  await expect(button).toHaveCSS('height', '64px');
  await expect(button).toHaveCSS('border-radius', '20px');
  await expect(button).toHaveCSS('background-color', 'rgb(226, 74, 60)');
  const buttonLabel = button.locator('.button__label');
  await expect(buttonLabel).toHaveCSS('font-size', '18px');
  await expect(buttonLabel).toHaveCSS('line-height', '22px');
  await expect(buttonLabel).toHaveCSS('font-weight', '600');
  await expect(buttonLabel).toHaveCSS('font-family', /Geist/);
  const buttonBox = await button.boundingBox();
  expect(buttonBox?.width).toBeCloseTo(88, 0);
  await button.screenshot({ path: testInfo.outputPath('figma-button-700.png') });

  const input = page.getByRole('textbox', { name: 'Figma input' });
  const inputRoot = page.getByTestId('figma-input-600').locator('.input__root');
  await expect(inputRoot).toHaveCSS('height', '56px');
  await expect(inputRoot).toHaveCSS('width', '320px');
  await expect(inputRoot).toHaveCSS('border-radius', '16px');
  await expect(input).toHaveCSS('font-size', '18px');
  await expect(input).toHaveCSS('line-height', '22px');
  await expect(input).toHaveCSS('font-family', /Geist/);
  await inputRoot.screenshot({ path: testInfo.outputPath('figma-input-600.png') });

  const checkbox = page.getByTestId('figma-checkbox-600').locator('.checkbox__root');
  await expect(checkbox).toHaveCSS('width', '32px');
  await expect(checkbox).toHaveCSS('height', '32px');
  await expect(checkbox.locator('.checkbox__icon')).toBeVisible();
  await checkbox.screenshot({ path: testInfo.outputPath('figma-checkbox-600.png') });

  const switchControl = page.getByTestId('figma-switch-600').locator('.switch__root');
  const knob = switchControl.locator('.switch__knob');
  await expect(switchControl).toHaveCSS('width', '56px');
  await expect(switchControl).toHaveCSS('height', '32px');
  await expect(knob).toHaveCSS('width', '24px');
  await expect(knob).toHaveCSS('height', '24px');
  const controlBox = await switchControl.boundingBox();
  const knobBox = await knob.boundingBox();
  expect(controlBox).not.toBeNull();
  expect(knobBox).not.toBeNull();
  if (controlBox && knobBox) {
    expect(knobBox.x - controlBox.x).toBeCloseTo(28, 0);
    expect(knobBox.y - controlBox.y).toBeCloseTo(4, 0);
  }
  await switchControl.screenshot({ path: testInfo.outputPath('figma-switch-600.png') });
  await switchControl.click();
  await expect(page.getByRole('switch', { name: 'Figma switch' })).not.toBeChecked();
  const uncheckedBox = await knob.boundingBox();
  if (controlBox && uncheckedBox) expect(uncheckedBox.x - controlBox.x).toBeCloseTo(4, 0);
});

test('all Button sizes match the source component heights', async ({ page }) => {
  await page.goto('/iframe.html?id=figma-reference-components--button-sizes&viewMode=story');
  const buttons = page.getByRole('button', { name: 'Label', exact: true });
  await expect(buttons).toHaveCount(8);
  for (const [index, height] of [64, 56, 48, 40, 32, 24, 20, 16].entries()) {
    await expect(buttons.nth(index)).toHaveCSS('height', `${height}px`);
  }
});

test('content primitives match the Figma reference dimensions', async ({ page }) => {
  await page.goto('/iframe.html?id=figma-reference-components--content-references&viewMode=story');
  const badge = page.getByTestId('figma-badge-600');
  await expect(badge).toHaveCSS('height', '32px');
  await expect(badge).toHaveCSS('border-radius', '8px');
  await expect(badge.locator('.badge__label')).toHaveCSS('font-size', '12px');
  await expect(badge.locator('.badge__label')).toHaveCSS('line-height', '14px');
  await expect(badge.locator('.badge__label')).toHaveCSS('font-weight', '400');
  const pimple = page.getByTestId('figma-pimple-700');
  await expect(pimple).toHaveCSS('width', '32px');
  await expect(pimple).toHaveCSS('height', '32px');
  await expect(pimple.locator('.pimple__label')).toHaveCSS('font-size', '16px');
  const loader = page.getByTestId('figma-loader');
  await expect(loader).toHaveCSS('width', '28px');
  await expect(loader).toHaveCSS('height', '28px');
  const richIcon = page.getByTestId('figma-rich-icon-900');
  await expect(richIcon).toHaveCSS('width', '80px');
  await expect(richIcon).toHaveCSS('height', '80px');
  await expect(richIcon.locator('svg')).toHaveCSS('width', '44px');
  await expect(richIcon.locator('svg')).toHaveCSS('height', '44px');
  await expect(richIcon.locator('[data-sambl-rich-icon-surface]')).toHaveCSS('mask-image', /url\(/);
  const flexButton = page.getByTestId('figma-flex-button-600');
  await expect(flexButton).toHaveCSS('height', '24px');
  await expect(flexButton.locator('.flex-button__content')).toHaveCSS('font-size', '18px');
  const chip = page.getByTestId('figma-chip-700');
  await expect(chip).toHaveCSS('height', '64px');
  await expect(chip.locator('.chip__label')).toHaveCSS('font-size', '18px');
  await expect(chip.locator('.chip__label')).toHaveCSS('font-weight', '400');
  const segment = page.getByTestId('figma-segment-700');
  await expect(segment).toHaveCSS('height', '56px');
  const textBox = await segment.locator('.segment__label').boundingBox();
  const segmentBox = await segment.boundingBox();
  if (!textBox || !segmentBox) throw new Error('Segment text is not rendered');
  expect(textBox.y - segmentBox.y).toBeCloseTo(17, 0);
});

test('a core variable changes the linked semantic, shared and component colors', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=figma-reference-components--references&viewMode=story');
  const button = page.getByRole('button', { name: 'Label', exact: true });
  await expect(button).toHaveCSS('background-color', 'rgb(226, 74, 60)');
  await page.addStyleTag({
    content: ':root, [data-theme=light] { --colors-core-palette-brand-400: #123456; }',
  });
  await expect(button).toHaveCSS('background-color', 'rgb(18, 52, 86)');
});

test('nested first-mode scope restores light aliases inside a dark parent', async ({ page }) => {
  await page.goto('/iframe.html?id=figma-reference-components--nested-themes&viewMode=story');
  await expect(page.getByRole('button', { name: 'Dark parent' })).toHaveCSS(
    'background-color',
    'rgb(204, 208, 210)',
  );
  await expect(page.getByRole('button', { name: 'Light child' })).toHaveCSS(
    'background-color',
    'rgb(42, 45, 47)',
  );
});

test('hidden compound parts disappear after closing or unchecking', async ({ page }) => {
  await page.goto('/iframe.html?id=components-feedback--popup-and-tooltip&viewMode=story');
  const trigger = page.getByRole('button', { name: 'Open dialog' });
  await trigger.click();
  const dialog = page.locator('[data-scope="dialog"][data-part="content"]');
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.goto('/iframe.html?id=figma-reference-components--references&viewMode=story');
  const checkbox = page.getByTestId('figma-checkbox-600');
  await checkbox.locator('.checkbox__root').click();
  await expect(checkbox.getByRole('checkbox')).not.toBeChecked();
  await expect(checkbox.locator('.checkbox__icon')).toBeHidden();
});

test('loading buttons keep the source surface while preventing activation', async ({ page }) => {
  await page.goto('/iframe.html?id=components-foundation--button-states&viewMode=story');
  const loading = page.getByRole('button', { name: 'Loading', exact: true });
  await expect(loading).toBeDisabled();
  await expect(loading).toHaveAttribute('aria-busy', 'true');
  await expect(loading).toHaveCSS('background-color', 'rgb(226, 74, 60)');
  await loading.hover();
  await expect(loading).toHaveCSS('background-color', 'rgb(226, 74, 60)');
});
