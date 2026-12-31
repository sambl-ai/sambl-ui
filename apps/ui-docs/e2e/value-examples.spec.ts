import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose } from './choose';
import { componentRoute } from './reference-routes';

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
}

test('Slider step, limits, thumb count and selection agree with the displayed code', async ({
  page,
}) => {
  await page.goto('/selection/slider');
  const preview = page.frameLocator('iframe');
  await choose(page, 'Example', 'Range');
  for (const name of ['Label', 'ValueText', 'MarkerGroup'])
    await page.getByRole('checkbox', { name, exact: true }).press('Space');
  await page.getByLabel('Max', { exact: true }).fill('200');
  await page.getByLabel('Step', { exact: true }).fill('5');
  const initial = page.getByLabel('Default value', { exact: true });
  await expect(initial).toHaveAttribute('placeholder', '50, 150');
  await initial.fill('33, 160');
  await expect(page.getByRole('alert')).toContainText('whole number of steps');
  await initial.fill('30, 160');
  const handles = preview.getByRole('slider');
  await expect(handles).toHaveCount(2);
  await expect(handles.first()).toHaveAttribute('aria-valuenow', '30');
  await expect(handles.last()).toHaveAttribute('aria-valuemax', '200');
  await expect(preview.getByText('200', { exact: true })).toBeVisible();
  const box = async (part: string) =>
    preview.locator(`[data-scope="slider"][data-part="${part}"]`).boundingBox();
  const [label, value] = await Promise.all([box('label'), box('value-text')]);
  expect(label && value && label.x + label.width + 10 < value.x).toBe(true);
  const [start, end, range] = await Promise.all([
    handles.first().boundingBox(),
    handles.last().boundingBox(),
    box('range'),
  ]);
  if (!start || !end || !range) throw Error('Missing range geometry');
  expect(range.x).toBeCloseTo(start.x + start.width / 2, 0);
  expect(range.x + range.width).toBeCloseTo(end.x + end.width / 2, 0);
  await choose(page, 'Example', 'Controlled value');
  await page.getByLabel('Value', { exact: true }).fill('15,40,180');
  await expect(handles).toHaveCount(3);
  await handles.nth(1).press('ArrowRight');
  await expect(handles.nth(1)).toHaveAttribute('aria-valuenow', '45');
  await expect(preview.locator('[data-part="value-text"]')).toContainText('45');
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const code = page.locator('.ui-code-view');
  await expect(code).toContainText('onValueChange');
  await expect(code).toContainText('value=15,40,180');
  await expect(code).not.toContainText('defaultValue=');
});

test('Loader filters tone by variant, repairs stale tone and accepts explicit track colors', async ({
  page,
}) => {
  await page.goto('/status/loader');
  await choose(page, 'Tone', 'curacao');
  await choose(page, 'Variant', 'static');
  await page.getByRole('combobox', { name: 'Tone' }).click();
  await expect(page.getByRole('option')).toHaveText(['light', 'dark']);
  await page.getByRole('option', { name: 'dark' }).click();
  await choose(page, 'Variant', 'tone');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await choose(page, 'Example', 'Custom colors');
  const icons = page.frameLocator('iframe').getByRole('status', { name: 'Loading' }).locator('svg');
  await expect(icons.first()).toHaveCSS('color', 'rgb(217, 207, 250)');
  await expect(icons.last()).toHaveCSS('color', 'rgb(103, 55, 200)');
  await audit(page);
});

test('Board examples keep the content inside the surface and the disclosure aligned', async ({
  page,
}) => {
  const frame = page.frameLocator('iframe');
  const board = frame.locator('[data-sambl-root="board"]');
  for (const name of ['cell', 'list', 'accordion']) {
    await page.goto(`${componentRoute(name)}`);
    await choose(page, 'Example', 'With Board');
    await expect(board).toContainText(
      name === 'cell' ? 'Design workspace' : name === 'list' ? 'Mobile app' : 'switch themes',
    );
  }
  const trigger = board.getByRole('button', { name: /switch themes/ });
  await trigger.press('Enter');
  const answer = board.getByText(/Set the theme attribute/);
  await expect(answer).toBeVisible();
  const header = await trigger.boundingBox();
  const chevron = await trigger.locator('svg').boundingBox();
  const content = await answer.boundingBox();
  if (!header || !chevron || !content) throw Error('Missing disclosure layout');
  expect(chevron.x).toBeGreaterThan(header.x + header.width - 50);
  expect(content.x).toBeCloseTo(header.x + 12, 0);
  expect(content.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  await audit(page);
  await choose(page, 'Example', 'Controlled value');
  const first = frame.getByRole('button', { name: /component styles/ });
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await first.press('Space');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
});

test('Tabs and Progress controlled examples reflect external state', async ({ page }) => {
  const frame = page.frameLocator('iframe');
  await page.goto('/navigation/tabs');
  await choose(page, 'Example', 'Controlled value');
  await frame.getByRole('tab', { name: 'Two' }).click();
  await expect(frame.getByText('Second panel')).toBeVisible();
  await page.goto('/status/progress');
  await choose(page, 'Example', 'Controlled value');
  await frame.getByRole('button', { name: 'Advance 10%' }).click();
  await expect(frame.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  await audit(page);
});
