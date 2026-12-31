import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import * as ColorIcons from '@sambl/icons/color';
import * as MonoIcons from '@sambl/icons/mono';
import { choose } from './choose';
import { componentRoute } from './reference-routes';

async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
}
test('the caller supplies each notification and can act, change placement and dismiss', async ({
  page,
}) => {
  test.setTimeout(55000);
  const frame = page.frameLocator('iframe');
  await page.goto('/overlays/snackbar');
  const snackbar = frame.locator('.snackbar__root');
  await frame.getByRole('button', { name: 'Show neutral snackbar' }).click();
  await expect(snackbar.getByText('Neutral notification')).toBeVisible();
  await expect(snackbar.getByText('Your changes are ready.')).toBeVisible();
  await expect(frame.locator('output')).toHaveText('Changes saved');
  await snackbar.getByRole('button', { name: 'Undo' }).click();
  await expect(frame.locator('output')).toHaveText('Draft');
  await expect(snackbar).toBeHidden();
  await choose(page, 'Intent', 'positive');
  await frame.getByRole('button', { name: 'Show positive snackbar' }).click();
  await expect(snackbar.getByText('Positive notification')).toBeVisible();
  await snackbar.getByRole('button', { name: 'Close snackbar' }).click();
  await choose(page, 'Example', 'connection');
  await page.setViewportSize({ width: 375, height: 812 });
  const choice = page.getByRole('combobox', { name: 'Intent' });
  const chevron = choice.locator('svg[data-part="indicator"]');
  await expect(chevron).toBeVisible();
  const box = await choice.boundingBox();
  const icon = await chevron.boundingBox();
  if (!box || !icon) throw new Error('Missing choice or chevron');
  expect(icon.x + icon.width).toBeLessThanOrEqual(box.x + box.width);
  expect(Math.abs(icon.y + icon.height / 2 - box.y - box.height / 2)).toBeLessThan(1);
  await page.locator('iframe').scrollIntoViewIfNeeded();
  await frame.getByRole('button', { name: 'Show snackbar' }).click();
  await expect(snackbar.getByText('Connection restored')).toBeVisible();
  await expect(snackbar.getByText('Changes can sync again.')).toBeVisible();
  await expect(snackbar.getByRole('button', { name: 'Close snackbar' })).toBeInViewport();
  await audit(page);
  await snackbar.getByRole('button', { name: 'Dismiss' }).click();
  await expect(snackbar).toBeHidden();
  for (const name of ['notification-provider', 'toast']) {
    await page.goto(`${componentRoute(name)}`);
    await choose(page, 'Placement', 'top-start');
    await frame.getByRole('button', { name: 'Show toast' }).click();
    await expect(frame.locator('.toast__root')).toHaveText('Changes saved');
    await expect(frame.locator('.toast__root')).toBeInViewport();
    await audit(page);
  }
});
test('balances the toast label only when its optional icon is present', async ({ page }) => {
  await page.goto('/overlays/toast');
  const frame = page.frameLocator('iframe');
  const trigger = frame.getByRole('button', { name: 'Show toast' });
  const toast = frame.getByRole('status', { name: 'Changes saved' });
  await trigger.click();
  await expect(toast.locator('.toast__label')).toHaveText('Changes saved');
  await expect(toast.locator('.toast__icon, .toast__compensation, button')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Icon', exact: true }).press('Space');
  await choose(page, 'Placement', 'top-start');
  await trigger.click();
  await expect(toast.locator('.toast__icon')).toHaveCSS('width', '40px');
  const end = toast.locator('.toast__label + .toast__compensation');
  await expect(end).toHaveAttribute('aria-hidden', 'true');
  await expect(end).toHaveCSS('width', '4px');
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const code = page.locator('.ui-code-view');
  await expect(code).toContainText('<Toast.Icon>');
  await expect(code).toContainText('<Toast.Label>');
  await expect(code).not.toContainText(
    /Toast\.(Title|Description|ActionTrigger|CloseTrigger|Compensation)/,
  );
});

test('uses a single semantic text element for all typography variants', async ({ page }) => {
  await page.goto('/content/semantic-text');
  const text = page.frameLocator('iframe').locator('[data-sambl-root="semantic-text"]');
  await expect(text).toHaveText('Project updated');
  await expect(text.locator(':scope > *')).toHaveCount(0);
  const large = await text.evaluate((node) => getComputedStyle(node).fontSize);
  await choose(page, 'Variant', 'paragraph-m');
  await expect(text).toHaveClass(/semantic-text__root--variant_paragraph-m/);
  await expect(text).not.toHaveCSS('font-size', large);
  await expect(page.locator('#api [id="SemanticText.variant"]')).toHaveCount(1);
  await expect(page.locator('#anatomy')).not.toContainText(/SemanticText\.[A-Z]/);
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.locator('.ui-code-view')).toContainText('<SemanticText variant="paragraph-m">');
});

test('shows every public icon with its export name and keeps the copied source plain', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/content/icon');
  const preview = page.frameLocator('iframe').locator('.ui-example');
  const packs = [
    { path: 'mono', title: 'Monochrome', names: Object.keys(MonoIcons) },
    { path: 'color', title: 'Color', names: Object.keys(ColorIcons) },
  ];
  for (const { path, names } of packs) {
    const group = preview.getByRole('region', { name: `@sambl/icons/${path}` });
    await expect(group.locator('svg + *')).toHaveText(names);
  }
  for (const { path, title, names } of packs) {
    await choose(page, 'Example', title);
    await expect(preview.getByRole('heading')).toHaveText(`@sambl/icons/${path}`);
    await expect(preview.locator('svg + *')).toHaveText(names);
  }
  for (const [option, label] of [
    ['Single icon', 'Sambl'],
    ['Project icon', 'Project'],
  ]) {
    await choose(page, 'Example', option);
    await expect(preview.locator('svg')).toHaveCount(1);
    await expect(preview.getByText(label, { exact: true })).toBeVisible();
  }
  await choose(page, 'Example', 'All packs');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await audit(page);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  for (const name of ['CLI command', 'Generated JSX']) {
    const code = page.locator('.ui-code-view').getByLabel(name, { exact: true }).locator('code');
    await expect(code.locator('[data-syntax]').first()).toBeVisible();
    await page.getByRole('button', { name: `Copy ${name}`, exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(await code.textContent());
  }
  await audit(page);
});
test('places tab bar icons beside or above labels without breaking navigation', async ({
  page,
}) => {
  await page.goto('/navigation/tab-bar');
  const frame = page.frameLocator('iframe');
  const item = frame.getByRole('link', { name: 'Projects' });
  await choose(page, 'Example', 'Icon beside label');
  await expect(item.locator('svg')).toBeVisible();
  await expect(item).toHaveCSS('flex-direction', 'row');
  const label = item.getByText('Projects');
  const selected = await label.evaluate((el) => getComputedStyle(el).color);
  await expect(item.locator('svg')).toHaveCSS('color', selected);
  await choose(page, 'Example', 'Icon above label');
  await expect(item).toHaveCSS('flex-direction', 'column');
  await frame.getByRole('link', { name: 'Library' }).click();
  await expect(frame.getByRole('link', { name: 'Library' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(label).not.toHaveCSS('color', selected);
  await expect(item.locator('svg')).toHaveCSS(
    'color',
    await label.evaluate((el) => getComputedStyle(el).color),
  );
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(item).toBeInViewport();
  await audit(page);
});
test('supplies field examples and validation from the application', async ({ page }) => {
  await page.goto('/fields/field');
  const frame = page.frameLocator('iframe');
  await choose(page, 'Example', 'phone');
  await expect(frame.getByRole('textbox', { name: 'Phone number' })).toHaveAttribute('type', 'tel');
  await choose(page, 'Example', 'search');
  const search = frame.getByRole('searchbox', { name: 'Find a project' });
  await expect(search).toHaveAttribute('type', 'search');
  await search.fill('Sambl');
  await expect(search).toHaveValue('Sambl');
  await choose(page, 'Example', 'validation');
  await expect(frame.getByText('Use at least three characters.')).toBeVisible();
  await audit(page);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(frame.getByText('Use at least three characters.')).toBeVisible();
  await audit(page);
  await frame.getByRole('textbox', { name: 'Project name' }).fill('Team');
  await expect(frame.getByText('Use at least three characters.')).toBeHidden();
  await page.goto('/fields/input');
  await choose(page, 'Example', 'currency');
  await expect(frame.getByLabel('Budget')).toHaveValue(/1,250/);
  await audit(page);
});
test('searches Core and returns from a direct style link', async ({ page }) => {
  await page.goto('/selection/chips');
  await page.getByRole('link', { name: 'Core style props' }).click();
  await expect(page.getByRole('heading', { name: 'Style props & tokens' })).toBeInViewport();
  await audit(page);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Chips' })).toBeVisible();
  await page.getByLabel('Search documentation').fill('createSamblElement');
  await page.getByRole('option', { name: 'Core · Elements & composition' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Core' })).toBeVisible();
});

test('fits external reveal actions in every Field size without changing input height', async ({
  page,
}) => {
  const frame = page.frameLocator('iframe');
  await page.goto('/fields/field');
  const dimensions = [
    ['400', 40, 16, 12],
    ['500', 48, 20, 14],
    ['600', 56, 24, 14],
  ] as const;
  for (const [size, height] of dimensions) {
    await choose(page, 'Size', size);
    await expect(frame.locator('.input__root')).toHaveCSS('height', `${height}px`);
  }
  await choose(page, 'Example', 'password');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
    for (const [size, height, button, eye] of dimensions) {
      await choose(page, 'Size', size);
      const action = frame.getByRole('button', { name: 'Show password' });
      await expect(frame.locator('.input__root')).toHaveCSS('height', `${height}px`);
      await expect(action).toHaveCSS('height', `${button}px`);
      await expect(action).toHaveCSS('width', `${button}px`);
      await expect(action.locator('svg')).toHaveCSS('height', `${eye}px`);
      const offset = await action.evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          (el.closest('.input__root')?.getBoundingClientRect().top ?? 0),
      );
      expect(offset).toEqual((height - button) / 2);
    }
    await audit(page);
  }
  await page.getByRole('checkbox', { name: 'Disabled', exact: true }).press('Space');
  await expect(frame.getByRole('button', { name: 'Show password' })).toBeDisabled();
  await expect(frame.getByLabel('Password', { exact: true })).toBeDisabled();
  await audit(page);
  await page.getByRole('checkbox', { name: 'Disabled', exact: true }).press('Space');
  await expect(frame.getByRole('button', { name: 'Show password' })).toBeEnabled();
});

test('the field example picker stays accessible while its options are open', async ({ page }) => {
  await page.goto('/fields/field');
  await page.getByRole('combobox', { name: 'Example', exact: true }).click();
  const options = page.getByRole('region', { name: 'Example options' });
  await expect(options.getByRole('option', { name: 'phone', exact: true })).toBeVisible();
  await audit(page);
  await options.getByRole('option', { name: 'phone', exact: true }).click();
  await expect(options).toBeHidden();
});

for (const theme of ['light', 'dark']) {
  test(`disabled fields keep their helper and error descriptions legible in ${theme}`, async ({
    page,
  }) => {
    await page.goto('/fields/field');
    const frame = page.frameLocator('iframe');
    if (theme === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
    await choose(page, 'Example', 'phone');
    await page.getByRole('checkbox', { name: 'Disabled', exact: true }).press('Space');
    await expect(frame.getByRole('textbox', { name: 'Phone number' })).toBeDisabled();
    await expect(frame.getByText('Include your country code.')).toBeVisible();
    await audit(page);
    await choose(page, 'Example', 'validation');
    await expect(frame.getByRole('textbox', { name: 'Project name' })).toBeDisabled();
    await expect(frame.getByText('Use at least three characters.')).toBeVisible();
    await audit(page);
  });
}
test('comparison gives each snackbar region a distinct name and an independent action', async ({
  page,
}) => {
  await page.goto('/overlays/snackbar');
  const frame = page.frameLocator('iframe');
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  const regions = frame.locator('[role=region][data-scope=toast]');
  await expect(regions).toHaveCount(5);
  expect(
    new Set(await regions.evaluateAll((items) => items.map((el) => el.getAttribute('aria-label'))))
      .size,
  ).toBe(5);
  await audit(page);
  await page.locator('iframe').scrollIntoViewIfNeeded();
  await frame.getByRole('button', { name: 'Show positive snackbar' }).click();
  await expect(frame.getByText('Positive notification')).toBeVisible();
  await audit(page);
  await frame.getByRole('button', { name: 'Undo' }).click();
  await expect(frame.getByText('Positive notification')).toBeHidden();
});
