import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import { componentRoute } from './reference-routes';

async function checkTarget(page: Page, id: string) {
  const row = page.locator(`[id="${id}"]`);
  await expect(row).toBeFocused();
  await expect(page.locator('[data-api-target]')).toHaveAttribute('id', id);
  await expect(row).toHaveCSS('outline-style', 'solid');
  await expect(row).toBeInViewport();
  await expect
    .poll(() =>
      row.evaluate(
        (element) =>
          element.getBoundingClientRect().top >=
          (document.querySelector('.ui-topbar')?.getBoundingClientRect().bottom ?? 0),
      ),
    )
    .toBe(true);
}

test('links anatomy, events, search, nested options and store methods to their declarations', async ({
  page,
}) => {
  await page.goto('/actions/button');
  const action = 'Button.Root.loading';
  await page.locator('#anatomy').getByRole('link', { name: 'loading', exact: true }).click();
  await checkTarget(page, action);
  await page.reload();
  await checkTarget(page, action);
  await expect(page.locator('.ui-on-this-page [aria-current]')).toHaveText('API & axes');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/selection/chips');
  await page.locator('.ui-event-index summary').click();
  await page
    .locator('.ui-event-index')
    .getByRole('link', { name: 'Chips.Root.onValueChange', exact: true })
    .click();
  await checkTarget(page, 'Chips.Root.onValueChange');
  const field = page.getByLabel('Search documentation');
  await field.fill('Tooltip.Root.positioning.placement');
  await field.press('Enter');
  await checkTarget(page, 'Tooltip.Root.positioning.placement');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/overlays/notification-provider#NotificationProvider.toaster.dismiss');
  await checkTarget(page, 'NotificationProvider.toaster.dismiss');
  await expect(page.locator('[id="NotificationProvider.toaster"]')).toHaveCount(1);
  await expect(page.locator('[id="NotificationProvider.toaster.dismiss"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('links shared element options once and keeps part-specific presets', async ({ page }) => {
  await page.goto('/actions/button#Button.Root.preset');
  await checkTarget(page, 'Button.Root');
  const api = page.locator('#api');
  await expect(
    api.locator('[id="Button.Root.preset"], [id="Button.Root.as"], [id="Button.Root.asChild"]'),
  ).toHaveCount(0);
  await expect(api.getByText('Shared Sambl props')).toHaveCount(0);
  await expect(api.locator('[id="Button.Label.preset"]')).toBeVisible();
  await api.getByRole('link', { name: 'preset', exact: true }).first().click();
  await expect(page).toHaveURL(/\/get-started\/core#styles$/);
  await page.goto('/content/rich-icon#RichIcon.Graphic');
  await checkTarget(page, 'RichIcon.Graphic');
  await expect(api.locator('[id$=".preset"]')).toHaveCount(0);
  const search = page.getByRole('combobox', { name: 'Search documentation' });
  await search.fill('RichIcon.Graphic.preset');
  await page.getByRole('option', { name: 'Core · Style props & tokens', exact: true }).click();
  await expect(page).toHaveURL(/\/get-started\/core#styles$/);
  await search.fill('Button.Label.preset');
  await page.getByRole('option', { name: 'Button · Label.preset', exact: true }).click();
  await checkTarget(page, 'Button.Label.preset');
  await page.goto('/content/typography#Typography.preset');
  await checkTarget(page, 'Typography.preset');
});

test('keeps descriptions and inline links on the anatomy type scale', async ({ page }) => {
  await page.goto('/actions/button');
  await expect(page.locator('#styles p a.ui-api-link').first()).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const styles = await page.evaluate(() => {
      const samples = [
        '#anatomy > p',
        '#api .ui-info-grid > p',
        '#api .ui-api-tables > p',
        '#styles .ui-info-grid > p',
        '#styles .ui-api-link',
        '#styles p .ui-api-link',
        '#accessibility li strong',
        '#accessibility li span',
        '#accessibility li a',
      ];
      return samples.map((selector) => {
        const node = document.querySelector(selector);
        if (!node) throw Error(selector);
        const style = getComputedStyle(node);
        return [style.fontFamily, style.fontSize, style.lineHeight, style.letterSpacing];
      });
    });
    expect(styles[0].slice(1, 3)).toEqual(['14px', '20px']);
    for (const style of styles) expect(style).toEqual(styles[0]);
  }
});

test('resolves the loading guide from the example route and on reload', async ({ page }) => {
  for (const [key, owner] of [
    ['button', 'Button'],
    ['flex-button', 'FlexButton'],
    ['input', 'Input'],
  ]) {
    await page.goto(`${componentRoute(key)}#styles`);
    const styles = page.locator('#styles');
    const names = ['loading', 'loadingIndicator'];
    if (key !== 'input') {
      names.push('loadingLabel');
      await styles.getByText('Custom loading indicator', { exact: true }).click();
      await expect(styles.locator('pre').first()).toContainText('loadingLabel="Saving changes"');
    } else {
      await expect(styles).not.toContainText('loadingLabel');
    }
    for (const name of names) {
      await styles.getByRole('link', { name, exact: true }).click();
      await checkTarget(page, `${owner}.Root.${name}`);
    }
    await page.reload();
    await checkTarget(page, `${owner}.Root.${names.at(-1)}`);
  }
});

test('follows related parts, shared styles and unambiguous control events', async ({ page }) => {
  await page.goto('/fields/field');
  const anatomy = page.locator('#anatomy');
  await anatomy.getByRole('link', { name: 'error', exact: true }).first().click();
  await checkTarget(page, 'Field.Root.error');
  await anatomy.getByRole('link', { name: 'Input.Root', exact: true }).first().click();
  await checkTarget(page, 'Input.Root');
  await expect(page.locator('main h1')).toHaveText('Input');
  await page.goBack();
  await checkTarget(page, 'Field.Root.error');
  for (const [key, name] of [
    ['input', 'Input'],
    ['inline-input', 'InlineInput'],
    ['textarea', 'Textarea'],
  ]) {
    await page.goto(`${componentRoute(key)}`);
    await anatomy.getByRole('link', { name: 'mask', exact: true }).click();
    await checkTarget(page, `${name}.Root.mask`);
    await page.locator('.ui-event-index summary').click();
    await page
      .locator('.ui-event-index')
      .getByRole('link', { name: `${name}.Root.onValueChange`, exact: true })
      .click();
    await checkTarget(page, `${name}.Root.onValueChange`);
  }
  await page.goto('/selection/radio');
  await anatomy.getByRole('link', { name: 'flexDirection', exact: true }).click();
  await expect(page.locator('#styles')).toBeInViewport();
  await expect(page).toHaveURL(/\/get-started\/core#styles$/);
});

test('keeps native props out of the tables and copies a deep link without navigating', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.goto('/actions/button');
  const api = page.locator('#api');
  const copy = api.getByRole('button', { name: 'Copy link to Button.Root.loading', exact: true });
  await expect(copy).toBeVisible();
  await expect(
    api.locator('[id="Button.Root.onClick"],[id="Button.Root.type"],[id="Button.Root.disabled"]'),
  ).toHaveCount(0);
  const current = page.url();
  await copy.click();
  await expect(page).toHaveURL(current);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(`${current}#Button.Root.loading`);
  await page.locator('#anatomy').getByRole('link', { name: 'Label.preset', exact: true }).click();
  await checkTarget(page, 'Button.Label.preset');
  await expect(page.locator('[id="Button.Label.preset"] .ui-origin')).toHaveText('Sambl');
  await page.goto('/selection/chips');
  await expect(page.locator('[id="Chips.Root.disabled"] .ui-origin')).toHaveText('Ark UI');
  await expect(page.locator('[id="Chips.Root.intent"] .ui-origin')).toHaveText('Sambl');
});

test('the link recipe resolves its text color from the active theme', async ({ page }) => {
  await page.goto('/actions/link');
  const link = page.frameLocator('iframe').getByRole('link').first();
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
    await expect(page.frameLocator('iframe').locator('html')).toHaveAttribute('data-theme', mode);
    await expect
      .poll(() =>
        link.evaluate((el) => {
          const sample = el.ownerDocument.createElement('span');
          sample.style.color = 'var(--colors-semantic-colors-content-brand-primary)';
          el.append(sample);
          const expected = getComputedStyle(sample).color;
          sample.remove();
          return getComputedStyle(el).color === expected;
        }),
      )
      .toBe(true);
  }
});

for (const [component, api] of Object.entries(uiCodeApiManifest.components)) {
  test(`${api.exportName} exposes unambiguous permalinks and a working preview`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${componentRoute(component)}`);
    await expect(page.locator('main h1')).toHaveText(api.exportName);
    await expect(page.locator('.ui-api-part').first()).toBeVisible();
    const frame = page.frameLocator('iframe');
    await expect(frame.locator('.ui-example > *').first()).toBeAttached();
    await expect(frame.locator('.ui-example')).not.toContainText(
      /Loading component|No live template is available/,
    );
    if (component === 'character-count')
      await expect(frame.locator('.ui-example output')).toHaveText(/0\s*\/\s*100/);
    const invalid = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('.ui-api-tables [id]'), (el) => el.id);
      const links = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('main a.ui-api-link'),
        (el) => el.hash.slice(1),
      );
      const targets = new Set(ids);
      const result = links.filter((id) => !targets.has(id));
      for (const id of ids) {
        const el = document.getElementById(id);
        const action = el?.querySelector(`button[aria-label="Copy link to ${id}"]`);
        if (
          !action ||
          el?.querySelector(`a[href="#${id}"]`) ||
          ids.indexOf(id) !== ids.lastIndexOf(id)
        )
          result.push(id);
      }
      if (document.querySelector('.ui-origin:not([data-source="Sambl"],[data-source="Ark UI"])'))
        result.push('origin');
      if (document.documentElement.scrollWidth > innerWidth) result.push('overflow');
      return result;
    });
    expect(invalid).toEqual([]);
    expect(errors).toEqual([]);
    const parts = api.parts.length
      ? api.parts.map((p) => `${api.exportName}.${p}`)
      : [api.exportName];
    const links = await page
      .locator('#anatomy .ui-data-group')
      .first()
      .locator('a')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(links).toEqual(parts.map((name) => `#${name}`));
  });
}
