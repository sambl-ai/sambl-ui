import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose } from './choose';
import { componentRoute } from './reference-routes';

for (const [name, label, unit] of [
  ['inline-input', 'Weight in kilograms', 'kg'],
  ['input', 'Volume in liters', 'L'],
  ['textarea', 'Speed in kilometers per hour', 'km/h'],
  ['field', 'Temperature in degrees Celsius', '°C'],
]) {
  test(`${name} places an Intl unit once and keeps the value editable`, async ({ page }) => {
    await page.goto(`${componentRoute(name)}`);
    await choose(page, 'Example', 'Unit');
    const frame = page.frameLocator('iframe');
    const editor = frame.getByRole('textbox', { name: label });
    const start = 'AddonStart';
    const end = 'AddonEnd';
    const slot = (side: string) =>
      frame.locator(
        name === 'inline-input'
          ? `[data-sambl-inline-${side === 'start' ? 'prefix' : 'postfix'}]`
          : `[data-sambl-addon="${side}"]`,
      );
    await expect(slot('end')).toHaveText(unit);
    for (const part of [start, end]) {
      await page.getByRole('checkbox', { name: part, exact: true }).press('Space');
      await expect(slot(part === start ? 'start' : 'end')).toHaveText(unit);
      await expect(frame.getByText(unit, { exact: true })).toHaveCount(1);
    }
    await editor.fill('42');
    await expect(editor).toHaveValue('42');
    if (name === 'field') {
      await page.getByRole('checkbox', { name: 'ClearTrigger', exact: true }).press('Space');
      await frame.getByRole('button', { name: 'Clear input' }).click();
      await expect(editor).toHaveValue('');
      await expect(slot('end')).toHaveText(unit);
    } else {
      await choose(page, 'Unit position', start);
      await expect(slot('start')).toHaveText(unit);
      await expect(editor).toHaveValue('42');
      await choose(page, 'Unit position', 'Inside value');
      await expect(editor).toHaveValue(`42 ${unit}`);
      await expect(frame.getByText(unit, { exact: true })).toHaveCount(0);
      await choose(page, 'Unit position', end);
      await expect(editor).toHaveValue('42');
      await expect(slot('end')).toHaveText(unit);
      await page.getByRole('button', { name: 'Code', exact: true }).click();
      await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText(
        'symbolPlacement="end"',
      );
      await choose(page, 'Example', name === 'textarea' ? 'Auto height' : 'Plain text');
      await expect(page.locator('pre[aria-label="Generated JSX"]')).not.toContainText(
        'symbolPlacement',
      );
    }
  });
}

test('unit render props follow the selected Intl unit and spelling without duplicate options', async ({
  page,
}) => {
  await page.goto('/fields/inline-input');
  await choose(page, 'Example', 'Unit render props');
  const frame = page.frameLocator('iframe');
  const editor = frame.getByRole('textbox', { name: 'Amount in kilogram' });
  await expect(editor).toHaveValue('2');
  await expect(frame.locator('[data-sambl-inline-postfix]')).toHaveText('kg');
  await expect(frame.getByRole('button', { name: /Switch to/ })).toHaveCount(0);
  await expect(frame.locator('[data-sambl-inline-postfix]')).toHaveCount(1);
  await expect(frame.locator('[data-sambl-inline-prefix]')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Unit', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Unit options' }).getByRole('option')).toHaveCount(
    await page.evaluate(() => Intl.supportedValuesOf('unit').length),
  );
  await page.getByRole('option', { name: 'ounce', exact: true }).click();
  await expect(frame.getByRole('textbox', { name: 'Amount in ounce' })).toHaveValue('2');
  await expect(frame.locator('[data-sambl-inline-postfix]')).toHaveText('oz');
  await frame.getByRole('textbox', { name: 'Amount in ounce' }).fill('1');
  await page.getByRole('combobox', { name: 'Unit spelling' }).click();
  await expect(
    page.getByRole('region', { name: 'Unit spelling options' }).getByRole('option'),
  ).toHaveCount(3);
  await page.getByRole('option', { name: 'long', exact: true }).click();
  await expect(frame.getByRole('textbox', { name: 'Amount in ounce' })).toHaveValue('1');
  await expect(frame.locator('[data-sambl-inline-postfix]')).toContainText('ounce');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText('intlUnit');
  await expect(page.locator('pre[aria-label="Generated JSX"]')).not.toContainText('Button');
  await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText("unit: 'ounce'");
  await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText(
    "unitDisplay: 'long'",
  );
});

for (const name of ['inline-input', 'input', 'textarea']) {
  test(`${name} changes compound units and currency placement in preview and code`, async ({
    page,
  }) => {
    await page.goto(componentRoute(name));
    await choose(page, 'Example', 'Unit');
    await choose(page, 'Unit', 'meter');
    await choose(page, 'Per', 'second');
    const frame = page.frameLocator('iframe');
    const start = 'AddonStart';
    const selector =
      name === 'inline-input' ? '[data-sambl-inline-prefix]' : '[data-sambl-addon="start"]';
    await choose(page, 'Unit position', start);
    await expect(frame.locator(selector)).toHaveText('m/s');
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText(
      "unit: 'meter-per-second'",
    );
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await choose(page, 'Example', 'Currency render props');
    await choose(page, 'Currency', 'EUR');
    await choose(page, 'Currency position', start);
    await expect(frame.locator(selector)).toHaveText('€');
    await expect(frame.getByRole('textbox')).not.toHaveValue(/€/);
    await choose(page, 'Currency position', 'Inside value');
    await expect(frame.getByRole('textbox')).toHaveValue(/€/);
    await expect(frame.getByText('€', { exact: true })).toHaveCount(0);
  });
}
