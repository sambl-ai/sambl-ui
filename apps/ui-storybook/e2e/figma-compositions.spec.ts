import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

// Figma field variants 1276:4039 / 1441:2737 / 1599:5317 / 1583:4813.
test('field shells preserve label, gap and native control dimensions', async ({ page }) => {
  await page.goto('/iframe.html?id=figma-composition-references--fields&viewMode=story');
  for (const id of ['text', 'password', 'search', 'textarea']) {
    const field = page.getByTestId(`figma-${id}-field`);
    await expect(field).toHaveCSS('height', '80px');
    await expect(field).toHaveCSS('width', '384px');
    await expect(field).toHaveCSS('gap', '8px');
    await expect(field.locator('label')).toHaveCSS('font-size', '14px');
    await expect(field.locator('label')).toHaveCSS('line-height', '16px');
    const surface = field.locator(id === 'textarea' ? '.textarea__root' : '.input__root');
    await expect(surface).toHaveCSS('height', '56px');
  }
  const password = page.getByLabel('Password label', { exact: true });
  await expect(page.getByRole('button', { name: 'Clear password' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show password' })).toHaveCSS('width', '24px');
  await password.fill('example');
  await expect(page.getByRole('button', { name: 'Clear password' })).toHaveCSS('width', '24px');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('example');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Clear password' }).click();
  await expect(password).toHaveValue('');
  await expect(password).toBeFocused();
  await expect(page.getByRole('button', { name: 'Clear password' })).toHaveCount(0);
  await expect(
    page.getByTestId('figma-search-field').locator('[data-sambl-addon="start"] > svg'),
  ).toHaveCSS('width', '24px');
  await expectNoA11yViolations(page);
});

test('Field aligns label and supporting content at both ends', async ({ page }) => {
  await page.goto('/iframe.html?id=compositions-field--options&viewMode=story');
  const root = page.locator('[data-sambl-root="shared-field-shell"]');
  const end = page.getByText('Optional');
  await expect(end).toBeVisible();
  await expect(end).toHaveCSS('font-size', '14px');
  const [bounds, label, labelEnd] = await Promise.all([
    root.boundingBox(),
    root.locator('label').boundingBox(),
    end.boundingBox(),
  ]);
  if (!bounds || !label || !labelEnd) throw new Error('Field label row missing');
  expect(labelEnd.x).toBeGreaterThan(label.x + label.width);
  expect(labelEnd.x + labelEnd.width).toBeCloseTo(bounds.x + bounds.width, 0);
  await expectNoA11yViolations(page);
});

test('search keeps its leading icon and puts the loader before the clear action', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=compositions-field--search-loading&viewMode=story');
  const search = page.getByRole('searchbox', { name: 'Search' });
  await expect(search).toHaveAttribute('placeholder', 'Search');
  await expect(page.locator('[data-sambl-input-loader]')).toBeVisible();
  const clear = page.getByRole('button', { name: 'Clear search' });
  await expect(clear).toHaveCount(0);
  await search.fill('library');
  await expect(page.locator('[data-sambl-input-loader] + button')).toHaveAccessibleName(
    'Clear search',
  );
  await clear.click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expectNoA11yViolations(page);
});

test('slider keeps the source track and knob geometry while responding to keys', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=figma-composition-references--range&viewMode=story');
  const track = page.locator('.slider__track');
  const knob = page.getByRole('slider');
  await expect(track).toHaveCSS('width', '288px');
  await expect(track).toHaveCSS('height', '4px');
  await expect(knob).toHaveCSS('width', '20px');
  await expect(knob).toHaveCSS('height', '20px');
  const trackBox = await track.boundingBox();
  const knobBox = await knob.boundingBox();
  if (!trackBox || !knobBox) throw new Error('Slider not visible');
  expect(trackBox.y - knobBox.y).toBeCloseTo(8, 0);
  const rangeBox = await page.locator('.slider__indicator').boundingBox();
  if (!rangeBox) throw new Error('Slider range not visible');
  expect(rangeBox.x).toBeCloseTo(trackBox.x, 0);
  expect(rangeBox.x + rangeBox.width).toBeCloseTo(knobBox.x + knobBox.width / 2, 0);
  await knob.focus();
  await page.keyboard.press('ArrowRight');
  await expect(knob).toHaveAttribute('aria-valuenow', '61');
  for (const [key, value] of [
    ['Home', '0'],
    ['End', '100'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(knob).toHaveAttribute('aria-valuenow', value);
    const edgeKnob = await knob.boundingBox();
    const edgeRange = await page.locator('.slider__indicator').boundingBox();
    if (!edgeKnob || !edgeRange) throw new Error('Slider edge not visible');
    expect(edgeKnob.x).toBeGreaterThanOrEqual(trackBox.x);
    expect(edgeKnob.x + edgeKnob.width).toBeLessThanOrEqual(trackBox.x + trackBox.width);
    expect(edgeRange.x).toBeCloseTo(trackBox.x, 0);
    expect(edgeRange.x + edgeRange.width).toBeCloseTo(edgeKnob.x + edgeKnob.width / 2, 0);
  }
});

test('Popup follows compact and wide placement, with token-linked surfaces', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/iframe.html?id=components-feedback--popup-and-tooltip&viewMode=story');
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const surface = page.locator('.popup__surface');
  await expect(surface).toHaveCSS('width', '359px');
  await expect(surface).toHaveCSS('border-radius', '24px');
  const compact = await surface.boundingBox();
  if (!compact) throw new Error('Popup not visible');
  expect(compact.y + compact.height).toBe(804);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(surface).toHaveCSS('width', '600px');
  const wide = await surface.boundingBox();
  if (!wide) throw new Error('Popup not visible');
  expect(wide.x).toBe(340);
  expect(wide.y + wide.height / 2).toBeCloseTo(396, 0);
});
