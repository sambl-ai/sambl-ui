import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose, openPlayground } from './choose';

test('Dropdown groups and dividers use Sambl geometry and retain Ark semantics', async ({
  page,
}) => {
  await openPlayground(page, '/selection/dropdown');
  await page.getByRole('checkbox', { name: 'ItemGroup' }).press('Space');
  await page.getByRole('checkbox', { name: 'Separator' }).press('Space');
  const frame = page.frameLocator('iframe');
  await frame.getByRole('button', { name: 'Open actions' }).click();
  const group = frame.getByRole('group', { name: 'Project' });
  await expect(group.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
  const label = frame.getByText('Project');
  await expect(label).toHaveClass(/dropdown__group-label/);
  await expect(label).toHaveCSS('padding-left', '8px');
  const divider = frame.getByRole('separator');
  await expect(divider).toHaveClass(/separator__root/);
  await expect(divider).toHaveCSS('width', '304px');
  await expect(divider).toHaveCSS('height', '1px');
  await expect(divider).toHaveCSS('margin-top', '4px');
  await expect(divider).toHaveCSS('margin-bottom', '4px');
  await expect(divider).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const menu = frame.getByRole('menu');
  await expect(menu).toHaveAttribute('data-sambl-pointer', '');
  await page.keyboard.press('Meta');
  await page.keyboard.press('Shift');
  await expect(menu).toHaveAttribute('data-sambl-pointer', '');
  await expect(menu).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('ArrowDown');
  await expect(menu).not.toHaveAttribute('data-sambl-pointer');
  await expect(menu).toHaveCSS('outline-style', 'solid');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await choose(page, 'Example', 'custom');
  await frame.getByRole('button', { name: 'Open actions' }).click();
  await expect(frame.getByRole('menuitem', { name: /Rename/ })).toContainText('Project');
});

test('the optional separator leaves equal space between ungrouped items', async ({ page }) => {
  await openPlayground(page, '/selection/dropdown');
  await page.getByRole('checkbox', { name: 'Separator' }).press('Space');
  const frame = page.frameLocator('iframe');
  await frame.getByRole('button', { name: 'Open actions' }).click();
  const duplicate = frame.getByRole('menuitem', { name: 'Duplicate' });
  const divider = frame.getByRole('separator');
  const archive = frame.getByRole('menuitem', { name: 'Archive' });
  await archive.hover();
  await expect
    .poll(async () => {
      const [above, line, below] = await Promise.all(
        [duplicate, divider, archive].map((item) => item.boundingBox()),
      );
      if (!above || !line || !below) return [];
      return [line.y - above.y - above.height, below.y - line.y - line.height];
    })
    .toEqual([4, 4]);
});

test('Select retains pointer and keyboard focus behavior', async ({ page }) => {
  await page.goto('/selection/select');
  const frame = page.frameLocator('iframe');
  await frame.getByRole('combobox').click();
  const listbox = frame.getByRole('listbox');
  await expect(listbox).toHaveAttribute('data-sambl-pointer', '');
  await page.keyboard.press('Meta');
  await page.keyboard.press('Shift');
  await expect(listbox).toHaveAttribute('data-sambl-pointer', '');
  await page.keyboard.press('ArrowDown');
  await expect(listbox).not.toHaveAttribute('data-sambl-pointer');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
