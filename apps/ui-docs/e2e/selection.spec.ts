import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose, openPlayground } from './choose';
import { componentRoute } from './reference-routes';

const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
};
const source = async (page: Page) => {
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  return page.locator('pre[aria-label="Generated JSX"]');
};

test('Select label activates one visible menu with the hidden field reserved for form submission', async ({
  page,
}) => {
  await page.goto('/selection/select');
  const frame = page.frameLocator('iframe');
  const label = frame.getByText('Choose a team', { exact: true });
  const trigger = frame.getByRole('combobox', { name: 'Choose a team' });
  const hidden = frame.locator('select[name="team"]');
  await expect(trigger).toBeVisible();
  await expect(label).toHaveAttribute('for', (await trigger.getAttribute('id')) ?? '');
  await hidden.evaluate((el) => {
    el.addEventListener('click', () => el.setAttribute('data-clicked', 'true'));
  });
  await trigger.press('Space');
  await expect(frame.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await label.click();
  await expect(frame.getByRole('listbox')).toHaveCount(1);
  await expect(hidden).not.toHaveAttribute('data-clicked');
  await page.keyboard.press('e');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('Engineering');
  await expect(trigger).toBeFocused();
  await expect(hidden).toHaveValue('engineering');
  await trigger.press('Enter');
  await expect(frame.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('checkbox', { name: 'Read only' }).press('Space');
  await label.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('checkbox', { name: 'Disabled' }).press('Space');
  await expect(trigger).toBeDisabled();
  // Playwright treats labels associated with disabled controls as disabled too.
  await label.click({ force: true });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(hidden).toBeDisabled();
  await expect(hidden).not.toHaveAttribute('data-clicked');
  await audit(page);
});

test('Select groups are named and custom options retain their accessible names and typeahead', async ({
  page,
}) => {
  await page.goto('/selection/select');
  const frame = page.frameLocator('iframe');
  const trigger = frame.getByRole('combobox');
  await expect(page.getByText('Optional parts', { exact: true })).toHaveCount(0);
  await expect(page.locator('#api')).not.toContainText('ClearTrigger');
  await choose(page, 'Example', 'Grouped items');
  await trigger.click();
  for (const name of ['Product development', 'Business']) {
    const group = frame.getByRole('group', { name });
    await expect(group.getByRole('option')).toHaveCount(2);
    await expect(group.getByText(name)).toHaveClass(/dropdown__group-label/);
    await expect(group.getByText(name)).toHaveCSS('padding-left', '8px');
  }
  await audit(page);
  await frame.getByRole('option', { name: 'Sales' }).click();
  await expect(trigger).toContainText('Sales');
  const jsx = await source(page);
  await expect(jsx).toContainText('Select.ItemGroupLabel');
  await expect(jsx).not.toContainText('Select.CustomItem');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await choose(page, 'Example', 'Item loading');
  await trigger.click();
  const loading = frame.getByRole('option', { name: 'Engineering' });
  await expect(loading).toHaveAttribute('aria-busy', 'true');
  await expect(loading).toBeDisabled();
  await expect(loading.locator('.loader__root')).toBeVisible();
  await expect(frame.getByRole('option', { name: 'Design' })).toBeEnabled();
  await page.keyboard.press('Escape');
  await choose(page, 'Example', 'Custom item');
  await expect(page.getByRole('checkbox', { name: 'Item loading' })).toHaveCount(0);
  await trigger.press('Enter');
  const option = frame.getByRole('option', { name: 'Engineering', exact: true });
  await expect(option).toContainText('15 members');
  await expect(option).toHaveClass(/select-custom-item__root/);
  await audit(page);
  await page.keyboard.press('e');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('Engineering');
  await expect(trigger).not.toContainText('members');
  await expect(await source(page)).toContainText('Select.CustomItemText');
  await expect(jsx).not.toContainText('Select.ItemGroup');
});

test('one disabled segment leaves the first option available', async ({ page }) => {
  await page.goto('/selection/segmented-control');
  const frame = page.frameLocator('iframe');
  await expect(page.getByRole('checkbox', { name: 'Item disabled' })).toHaveCount(0);
  await choose(page, 'Example', 'Item disabled');
  await expect(frame.getByRole('radio', { name: 'List' })).toBeEnabled();
  await expect(frame.getByRole('radio', { name: 'Grid' })).toBeDisabled();
  await expect(await source(page)).toContainText('value="grid" disabled');
});

for (const [family, role, label, action, result, binding] of [
  ['checkbox', 'checkbox', 'Send email updates', 'Space', 'Unsubscribed', 'checked={checked}'],
  ['checkbox', 'checkbox', 'SMS', 'Space', 'Email, SMS', 'value={channels}'],
  ['switch', 'switch', 'Notifications', 'Space', 'Notifications off', 'checked={checked}'],
  ['radio', 'radio', 'Monthly', 'ArrowRight', 'Billed yearly', 'value={cycle}'],
  ['segmented-control', 'radio', 'List', 'ArrowRight', 'Grid view', 'value={view}'],
  ['chips', 'radio', 'Code', 'Space', 'code', 'value={categories}'],
  ['select', 'combobox', 'Choose a team', 'Enter', 'Selected team · Engineering', 'value={team'],
] as const) {
  test(`${family} controls ${label} with visible feedback and a matching code snippet`, async ({
    page,
  }) => {
    await page.goto(`${componentRoute(family)}`);
    const frame = page.frameLocator('iframe');
    const group = label === 'SMS';
    await choose(page, 'Example', group ? 'Controlled group' : 'Controlled value');
    await expect(frame.locator('output')).not.toHaveText(result);
    await frame.getByRole(role, { name: label, exact: true }).press(action);
    if (family === 'select') {
      await expect(frame.getByRole('listbox')).toBeFocused();
      await page.keyboard.press('e');
      await expect(frame.getByRole('option', { name: 'Engineering' })).toHaveAttribute(
        'data-highlighted',
      );
      await page.keyboard.press('Enter');
    }
    await expect(frame.locator('output')).toHaveText(result);
    await audit(page);
    const jsx = await source(page);
    await expect(jsx).toContainText('useState');
    await expect(jsx).toContainText(binding);
    await expect(jsx).toContainText(
      role === 'switch' || (role === 'checkbox' && !group) ? 'onCheckedChange' : 'onValueChange',
    );
    await expect(jsx).toContainText('<output>');
    await expect(jsx).not.toContainText(/defaultChecked|defaultValue/);
    await expect(page.locator('pre[aria-label="CLI command"]')).toContainText(
      group ? '--input example=controlled-group' : '--input example=controlled',
    );
  });
}

test('the optional Chips icon applies to each item, including controlled and disabled options', async ({
  page,
}) => {
  await openPlayground(page, '/selection/chips');
  const frame = page.frameLocator('iframe');
  await page.getByRole('checkbox', { name: 'Icon', exact: true }).press('Space');
  for (const [example, count] of [
    ['', 2],
    ['One Chip Disabled', 2],
    ['Controlled value', 3],
  ] as const) {
    if (example) await choose(page, 'Example', example);
    await expect(frame.getByRole('radio')).toHaveCount(count);
    for (const item of await frame.getByRole('radio').all())
      await expect(item.locator('svg.chip__icon')).toHaveCount(1);
  }
  await audit(page);
  const jsx = await source(page);
  await expect(jsx).toContainText('Chips.Item.Icon');
  expect((await jsx.innerText()).match(/<Chips\.Item\.Icon>/g)).toHaveLength(3);
});
