import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose, openPlayground } from './choose';
import { componentRoute } from './reference-routes';

const toggle = (page: Page, name: string) =>
  page.getByRole('checkbox', { name, exact: true }).press('Space');
const preview = (page: Page) => page.frameLocator('iframe');
const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
};

test('configures field and control parts independently and keeps an accessible label', async ({
  page,
}) => {
  await openPlayground(page, '/fields/field');
  const frame = preview(page);
  const input = frame.getByRole('textbox', { name: 'Project name' });
  await expect(
    page
      .getByRole('group', { name: 'Field parts' })
      .getByRole('checkbox', { name: 'Label', exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole('group', { name: 'Control parts' }).getByRole('checkbox', { name: 'AddonEnd' }),
  ).toBeVisible();
  for (const name of [
    'LabelEnd',
    'SupportingStart',
    'SupportingEnd',
    'AddonStart',
    'AddonEnd',
    'ClearTrigger',
  ])
    await toggle(page, name);
  const label = await frame.getByText('Project name', { exact: true }).boundingBox();
  const details = await frame.getByText('Details').boundingBox();
  const root = await frame.locator('.input__root').boundingBox();
  if (!label || !details || !root) throw new Error('Missing label row');
  expect(details.x).toBeGreaterThan(label.x + label.width);
  expect(details.x + details.width).toBeCloseTo(root.x + root.width, 0);
  await input.fill('Host');
  await expect(frame.getByLabel('4 of 32 characters')).toBeVisible();
  await toggle(page, 'Error');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(frame.locator('.input__root')).toHaveAttribute('data-invalid', '');
  await expect(frame.locator('[data-part="error-text"]')).toHaveText('Check this value.');
  await toggle(page, 'Label');
  await expect(frame.getByText('Details')).toHaveCount(0);
  await expect(input).toHaveValue('Host');
  await expect(input).toHaveAttribute('aria-label', 'Project name');
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const code = page.locator('pre[aria-label="Generated JSX"]');
  for (const part of [
    'Field.Control',
    'Field.SupportingStart',
    'Input.AddonStart',
    'Input.AddonEnd',
    'Field.ClearTrigger',
  ])
    await expect(code).toContainText(part);
  await expect(code).toContainText("import { CloseIcon } from '@sambl/icons';");
  await expect(code).toContainText('<Field.ClearTrigger asChild>');
  await expect(code).not.toContainText('Field.Label');
  await expect(page.locator('pre[aria-label="CLI command"]')).toContainText('--input label=false');
});

test('uses a leading search icon and puts progress before the clear action', async ({ page }) => {
  await openPlayground(page, '/fields/field');
  await choose(page, 'Example', 'search');
  const frame = preview(page);
  const input = frame.getByRole('searchbox', { name: 'Find a project' });
  const clear = frame.getByRole('button', { name: 'Clear input' });
  await expect(input).toHaveAttribute('placeholder', 'Search');
  await expect(frame.locator('[data-sambl-addon="start"] svg')).toBeVisible();
  await expect(clear).toHaveCount(0);
  await input.fill('Report');
  await toggle(page, 'Loading');
  const spinner = frame.locator('[data-sambl-input-loader]');
  await expect(spinner).toBeVisible();
  await expect(clear).toBeVisible();
  expect(
    await spinner.evaluate((node) => node.nextElementSibling?.getAttribute('aria-label')),
  ).toBe('Clear input');
  await clear.press('Enter');
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(clear).toHaveCount(0);
  await expect(spinner).toBeVisible();
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText(
    '<Input.Root loading type="search"',
  );
});

test('the search loader follows the original extra brand tone and input icon size in each theme', async ({
  page,
}) => {
  await openPlayground(page, '/fields/field');
  await choose(page, 'Example', 'search');
  await toggle(page, 'Loading');
  const frame = preview(page);
  const loader = frame.locator('[data-sambl-input-loader] [data-sambl-root="loader"]');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
    for (const [size, width] of [
      ['400', '16px'],
      ['500', '20px'],
      ['600', '24px'],
    ]) {
      await choose(page, 'Size', size);
      await expect(loader).toHaveClass(/--tone_brand-extra( |$)/);
      await expect(loader).toHaveCSS('width', width);
      await expect(loader).toHaveCSS('height', width);
      await expect(frame.locator('[data-sambl-addon="start"] svg')).toHaveCSS('width', width);
    }
  }
});

test('keeps the password toggle and clear action independent in both themes', async ({ page }) => {
  await openPlayground(page, '/fields/field');
  await choose(page, 'Example', 'password');
  const frame = preview(page);
  const input = frame.getByLabel('Password', { exact: true });
  const clear = frame.getByRole('button', { name: 'Clear input' });
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
    await expect(clear).toHaveCount(0);
    await input.fill('Sample');
    await frame.getByRole('button', { name: 'Show password' }).press('Space');
    await expect(input).toHaveAttribute('type', 'text');
    await expect(input).toHaveValue('Sample');
    await expect(frame.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await audit(page);
    await frame.getByRole('button', { name: 'Hide password' }).press('Space');
    await clear.click();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    await expect(input).toHaveAttribute('type', 'password');
  }
});

for (const name of ['input', 'inline-input']) {
  test(`applies a mask only when selected on ${name}`, async ({ page }) => {
    await page.goto(`${componentRoute(name)}`);
    const frame = preview(page);
    const editor = frame.getByRole('textbox');
    await editor.fill('0123ab');
    await expect(editor).toHaveValue('0123ab');
    await choose(page, 'Example', 'masked');
    const code = frame.getByLabel('Access code', { exact: true });
    await code.pressSequentially('8A1BZ12x34');
    await expect(code).toHaveValue('AB-1234');
    await code.fill('ЯЦ-0007');
    await expect(code).toHaveValue('ЯЦ-0007');
    await choose(page, 'Example', 'currency');
    await expect(frame.getByLabel('Budget')).toHaveValue(/1,250/);
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    await expect(page.locator('pre[aria-label="Generated JSX"]')).toContainText('mask=');
  });
}

for (const name of ['field', 'input', 'inline-input', 'textarea']) {
  test(`edits the controlled value example for ${name}`, async ({ page }) => {
    await page.goto(`${componentRoute(name)}`);
    await choose(page, 'Example', 'Controlled value');
    const frame = preview(page);
    const editor = frame.getByRole('textbox');
    await editor.fill('Team');
    await expect(editor).toHaveValue('Team');
    await toggle(page, 'Read only');
    await expect(editor).not.toBeEditable();
    await expect(editor).toHaveValue('Team');
    await toggle(page, 'Read only');
    await audit(page);
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    const jsx = page.locator('pre[aria-label="Generated JSX"]');
    await expect(jsx).toContainText('value={value}');
    await expect(jsx).toContainText('onChange=');
    await expect(jsx).not.toContainText('defaultValue=');
  });
}

test('clears each field editor and updates the visible count and accessible name', async ({
  page,
}) => {
  await openPlayground(page, '/fields/field');
  const frame = preview(page);
  for (const example of ['Controlled value', 'inline', 'phone', 'masked']) {
    await choose(page, 'Example', example);
    await toggle(page, 'SupportingEnd');
    await toggle(page, 'ClearTrigger');
    const editor = frame.getByRole('textbox');
    await editor.fill(example === 'masked' ? 'AB12' : '1234');
    const count = example === 'masked' ? '5' : example === 'phone' ? '6' : '4';
    await expect(frame.getByLabel(`${count} of 32 characters`)).toHaveText(`${count} / 32`);
    const clear = frame.getByRole('button', { name: 'Clear input', exact: true });
    await expect(clear.locator('svg')).toBeVisible();
    await toggle(page, 'Disabled');
    await expect(clear).toHaveCount(0);
    await toggle(page, 'Disabled');
    await clear.press('Space');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('');
    await expect(frame.getByLabel('0 of 32 characters')).toHaveText('0 / 32');
    await expect(clear).toHaveCount(0);
  }
  await audit(page);
});

test('masks typed and pasted phone numbers and keeps native required validation', async ({
  page,
}) => {
  await openPlayground(page, '/fields/field');
  await choose(page, 'Example', 'phone');
  await toggle(page, 'Required');
  const frame = preview(page);
  const phone = frame.getByRole('textbox', { name: 'Phone number', exact: true });
  await expect(phone).toHaveAttribute('required', '');
  await expect(phone).toHaveAttribute('autocomplete', 'tel');
  await expect(phone).toHaveAttribute('placeholder', '+9 999 999 99 99');
  expect(await phone.evaluate((node: HTMLInputElement) => node.validity.valueMissing)).toBe(true);
  await phone.pressSequentially('12025550123');
  await expect(phone).toHaveValue('+1 202 555 01 23');
  expect(await phone.evaluate((node: HTMLInputElement) => node.validity.valid)).toBe(true);
  await phone.press('Backspace');
  await expect(phone).toHaveValue('+1 202 555 01 2');
  await phone.fill('+7 (701) 222-33-44');
  await expect(phone).toHaveValue('+7 701 222 33 44');
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const jsx = page.locator('pre[aria-label="Generated JSX"]');
  await expect(jsx).toContainText('mask="+9 999 999 99 99"');
  await expect(jsx).toContainText('placeholder="+9 999 999 99 99"');
  await expect(jsx).toContainText('<Field.Root required>');
  await expect(jsx).not.toContainText('RequiredIndicator');
});

test('shows a multiline field with validation and count but no input actions', async ({ page }) => {
  await openPlayground(page, '/fields/field');
  await choose(page, 'Example', 'textarea');
  await expect(page.getByRole('checkbox', { name: 'ClearTrigger' })).toHaveCount(0);
  const parts = page.getByRole('group', { name: 'Control parts' });
  await expect(parts.getByRole('checkbox', { name: 'AddonStart' })).toBeVisible();
  await expect(parts.getByRole('checkbox', { name: 'AddonEnd' })).toBeVisible();
  await toggle(page, 'AddonStart');
  await toggle(page, 'AddonEnd');
  await toggle(page, 'SupportingEnd');
  await toggle(page, 'Required');
  const frame = preview(page);
  const notes = frame.getByRole('textbox', { name: 'Notes', exact: true });
  await expect(notes).toHaveAttribute('required', '');
  await notes.fill('One\nTwo');
  await expect(frame.getByLabel('7 of 32 characters')).toHaveText('7 / 32');
  await toggle(page, 'Error');
  await expect(notes).toHaveAttribute('aria-invalid', 'true');
  await expect(frame.getByText('Check this value.')).toBeVisible();
  await expect(notes).toHaveValue('One\nTwo');
  await notes.fill('');
  await expect(frame.getByLabel('0 of 32 characters')).toHaveText('0 / 32');
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const code = page.locator('pre[aria-label="Generated JSX"]');
  await expect(code).toContainText('rows={1}');
  await expect(code).toContainText('<Textarea.Root');
  await expect(code).toContainText('<Textarea.AddonStart>Notes</Textarea.AddonStart>');
  await expect(code).toContainText('<Textarea.AddonEnd>Draft</Textarea.AddonEnd>');
  await expect(code).not.toContainText('CloseIcon');
});

test('allows independent count, limit and validation overrides', async ({ page }) => {
  await openPlayground(page, '/fields/character-count');
  await page.getByRole('spinbutton', { name: 'Count', exact: true }).fill('9');
  await page.getByRole('spinbutton', { name: 'Total', exact: true }).fill('32');
  await toggle(page, 'Error');
  const counter = preview(page).getByRole('status', { name: '9 of 32 characters' });
  await expect(counter).toHaveText('9 / 32');
  await expect(counter).toHaveAttribute('data-invalid', '');
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const jsx = page.locator('pre[aria-label="Generated JSX"]');
  await expect(jsx).toContainText('<CharacterCount count={9} total={32} error />');
});
