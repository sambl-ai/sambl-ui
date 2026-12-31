import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { componentRoute } from './reference-routes';

const search = (page: Page) => page.getByRole('combobox', { name: 'Search documentation' });
async function audit(page: Page) {
  const report = await new AxeBuilder({ page }).analyze();
  expect(
    report.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
  ).toEqual([]);
}
async function checkAnchor(page: Page, selector: string) {
  const heading = page.locator(selector);
  await expect(heading).toBeFocused();
  const bottom = await page.locator('.ui-topbar').evaluate((e) => e.getBoundingClientRect().bottom);
  await expect
    .poll(() => heading.evaluate((e) => e.getBoundingClientRect().top))
    .toBeGreaterThanOrEqual(bottom);
  await expect(heading).toBeInViewport();
}

test('sticky documentation search highlights grouped parts and navigates actual headings', async ({
  page,
}) => {
  await page.goto('/selection/chips');
  await page.locator('#accessibility').scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
  expect(await page.locator('.ui-topbar').evaluate((e) => e.getBoundingClientRect().top)).toBe(0);
  const field = search(page);
  const theme = page.getByRole('button', { name: 'Dark theme' });
  await theme.focus();
  await page.keyboard.press('Meta+k');
  await expect(field).toBeFocused();
  await field.fill('[a](+*?<>');
  await expect(page.getByText('No matching documentation.')).toBeVisible();
  await field.press('Escape');
  await expect(theme).toBeFocused();
  await page.keyboard.press('Control+k');
  await field.fill('Input');
  await expect(page.locator('.ui-result-group').first()).toHaveText('Input');
  await expect(
    page.getByRole('option', { name: 'Input · Anatomy', exact: true }).locator('mark'),
  ).toHaveText('Input');
  await expect(page.getByRole('option', { name: 'Input · Input', exact: true })).not.toContainText(
    'Input input Fields',
  );
  await field.press('ArrowUp');
  await expect(page.locator('#doc-results [role=option][aria-selected=true]')).toBeInViewport();
  await field.press('ArrowDown');
  await field.press('ArrowDown');
  await audit(page);
  await field.press('Enter');
  await expect(page).toHaveURL(/\/fields\/input#anatomy$/);
  await checkAnchor(page, '#anatomy h2');
  await field.fill('Root.showMask');
  await page.getByRole('option', { name: 'InlineInput · API & axes' }).click();
  await checkAnchor(page, '#api h2');
  await field.fill('Style props');
  await page.getByRole('option', { name: 'Core · Style props & tokens' }).click();
  await checkAnchor(page, '#styles h2');
  await field.fill('inherits size and intent');
  await expect(page.getByRole('option', { name: 'Chips · Anatomy' }).locator('mark')).toHaveText(
    'inherits size and intent',
  );
  for (const term of [
    'diamond',
    'currentColor',
    '--color-mode preserve',
    'plus.tsx',
    'Icons Generator',
  ]) {
    await field.fill(term);
    await expect(
      page.getByRole('option', { name: 'Icon · Icon packs', exact: true }).locator('mark'),
    ).toHaveText(term);
  }
  await page.getByRole('option', { name: 'Icon · Icon packs', exact: true }).click();
  await checkAnchor(page, '#icons h2');
});

test('finds boxSize and demonstrates tokens, breakpoints and a single-side override', async ({
  page,
}) => {
  await page.goto('/actions/button');
  await search(page).fill('boxSize');
  await page.getByRole('option', { name: 'Core · boxSize', exact: true }).click();
  await checkAnchor(page, '#boxSize h2');
  const section = page.locator('#boxSize');
  await expect(section.locator('pre')).toContainText('boxSize="300"');
  await expect(section.locator('pre')).toContainText('boxSize="core.size.300"');
  await expect(section.locator('pre')).toContainText(/md=\{\{\s*boxSize:\s*['"]500['"]/);
  const samples = section.locator('div[aria-hidden="true"]');
  await expect(samples.first()).toHaveCSS('width', '24px');
  await expect(samples.last()).toHaveCSS('width', '40px');
  await expect(samples.last()).toHaveCSS('height', '24px');
});
test('finds both box limits and renders shared element defaults without DOM attributes', async ({
  page,
}) => {
  await page.goto('/actions/button');
  for (const name of ['minBoxSize', 'maxBoxSize']) {
    await search(page).fill(name);
    await page.getByRole('option', { name: 'Core · minBoxSize & maxBoxSize', exact: true }).click();
    await checkAnchor(page, '#boxLimits h2');
  }
  await page.reload();
  const limits = page.locator('#boxLimits');
  await expect(limits.locator('h2')).toBeInViewport();
  const samples = limits.locator('span[aria-hidden="true"]').filter({ hasText: /^Aa$/ });
  await expect(samples).toHaveCount(4);
  for (const [index, [width, height]] of [
    [32, 32],
    [48, 48],
    [64, 64],
    [80, 64],
  ].entries()) {
    await expect(samples.nth(index)).toHaveCSS('width', `${width}px`);
    await expect(samples.nth(index)).toHaveCSS('height', `${height}px`);
  }
  await expect(limits.locator('[minboxsize], [maxboxsize], [boxsize], [preset]')).toHaveCount(0);
  await expect(limits.locator('pre')).toContainText(
    /minBoxSize=\{\{\s*base:\s*16,\s*md:\s*['"]300['"]/,
  );
  await expect(limits.locator('pre')).toContainText(/md=\{\{\s*maxBoxSize:\s*['"]500['"]/);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole('button', { name: 'Browse components' })).toBeVisible();
  await page.getByRole('button', { name: 'Browse components' }).click();
  await expect(page.getByRole('link', { name: 'Installation' })).toHaveAttribute(
    'href',
    '/get-started/installation',
  );
  await audit(page);
});

async function checkSelections(page: Page) {
  const labels = page.locator(
    '.ui-playground-controls .ui-choice-trigger [data-sambl-button-label]',
  );
  await expect(labels.first().locator('[data-part="value-text"]')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const clipped = await labels.evaluateAll((nodes) =>
    nodes
      .filter((label) => {
        const value = label.querySelector('[data-part="value-text"]');
        return (
          !value || label.scrollWidth > label.clientWidth || value.scrollWidth > value.clientWidth
        );
      })
      .map((label) => label.textContent),
  );
  expect(clipped, page.url()).toEqual([]);
}

test('keeps playground values visible at desktop layout boundaries', async ({ page }) => {
  for (const name of ['field', 'notification-provider', 'typography']) {
    await page.goto(`${componentRoute(name)}`);
    for (const width of [1001, 1191, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      await checkSelections(page);
    }
  }
});

test('wraps a wider system font within the selected value without losing the indicator', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1001, height: 850 });
  await page.goto('/fields/field');
  await page.addStyleTag({
    content: '.ui-playground-controls [data-part="value-text"] { letter-spacing: 3px }',
  });
  await checkSelections(page);
  const trigger = page
    .locator('.ui-playground-controls .ui-choice-trigger')
    .filter({ hasText: 'Component default' })
    .first();
  const label = trigger.locator('[data-sambl-button-label]');
  await expect(label).toBeVisible();
  const wrapped = await label.evaluate((element) => {
    const trigger = element.closest('button');
    const indicator = trigger?.querySelector('[data-part="indicator"]');
    if (!trigger || !indicator) throw new Error('Expected a select button and indicator');
    const rect = element.getBoundingClientRect();
    const outer = trigger.getBoundingClientRect();
    const icon = indicator.getBoundingClientRect();
    return (
      rect.height > Number.parseFloat(getComputedStyle(element).lineHeight) &&
      rect.top >= outer.top &&
      rect.bottom <= outer.bottom &&
      rect.right <= icon.left &&
      icon.right <= outer.right
    );
  });
  expect(wrapped).toBe(true);
});

test.describe('touch navigation', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 810 } });
  test('keeps narrow playground selections readable', async ({ page }) => {
    for (const name of [
      'field',
      'list',
      'inline-input',
      'rich-icon',
      'separator',
      'tabs',
      'input',
      'textarea',
      'select',
    ]) {
      await page.goto(`${componentRoute(name)}`);
      const controls = page.locator('.ui-playground-controls');
      await checkSelections(page);
      await expect(controls.locator('.ui-controls').first()).toHaveCSS(
        'grid-template-columns',
        /^\d+(?:\.\d+)?px$/,
      );
    }
  });

  test('searches a dark page on a phone and follows a part without losing the header', async ({
    page,
  }) => {
    await page.goto('/fields/input');
    await page.getByRole('button', { name: 'Dark theme' }).tap();
    await page.getByRole('button', { name: 'Browse components' }).tap();
    await expect(
      page
        .getByRole('navigation', { name: 'Component reference' })
        .getByRole('link', { name: 'Button', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Browse components' }).tap();
    await page.locator('#accessibility').scrollIntoViewIfNeeded();
    expect(
      await page.locator('.ui-topbar').evaluate((e) => e.getBoundingClientRect().height),
    ).toBeLessThan(125);
    await search(page).tap();
    await search(page).fill('AddonEnd');
    await audit(page);
    await page.setViewportSize({ width: 375, height: 448 });
    const option = page.getByRole('option', { name: 'Input · Anatomy', exact: true });
    await option.scrollIntoViewIfNeeded();
    await expect(option).toBeInViewport();
    await option.tap();
    await page.setViewportSize({ width: 375, height: 810 });
    await checkAnchor(page, '#anatomy h2');
    await expect(search(page)).toBeInViewport();
    const code = page.locator('#anatomy pre').first();
    await expect(code).toHaveCSS('white-space', 'pre');
    expect(await code.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    await audit(page);
  });
});

test('finds installation instructions for the provider and both frameworks', async ({ page }) => {
  await page.goto('/actions/button');
  const result = page.getByRole('option', { name: 'Installation · Next.js', exact: true });
  await search(page).fill('withSamblUi');
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/get-started\/installation#next$/);
  await checkAnchor(page, '#next h2');
  await expect(page.locator('#next pre[aria-label="next.config.mjs"]')).toContainText(
    "from '@sambl/ui-config/next'",
  );
  await expect(page.locator('#next pre[aria-label="app/providers.tsx"]')).toContainText(
    "import config from './sambl-config'",
  );
  await search(page).fill('sambl-ui-config init');
  await page.getByRole('option', { name: 'Installation · Use your own design' }).click();
  await expect(page.locator('#design')).toContainText(
    'pnpm sambl-ui-config init ./project.contract.json',
  );
  await expect(page.locator('#typegen')).toContainText('pnpm sambl-ui-config typegen');
  await audit(page);
});
