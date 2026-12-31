import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose, openPlayground } from './choose';
import { componentRoute } from './reference-routes';

test('navigates components, generates code and supports keyboard disclosure', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What is Sambl UI?', level: 1 })).toBeVisible();
  await page.getByLabel('Search documentation').fill('accordion');
  await page.getByRole('option', { name: 'Accordion · Accordion', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Accordion', exact: true, level: 1 }),
  ).toBeVisible();
  const trigger = page
    .frameLocator('iframe')
    .getByRole('button', { name: /Where do component styles/ });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.frameLocator('iframe').getByText(/The active Sambl provider/)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Item', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(
    page.locator('.ui-code-view').getByText("import { Accordion, Typography } from '@sambl/ui'", {
      exact: false,
    }),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('shows Input addons and keeps search navigation available', async ({ page }) => {
  await openPlayground(page, '/fields/input');
  await expect(page.getByRole('heading', { name: 'Input', exact: true, level: 1 })).toBeVisible();
  await page.getByRole('checkbox', { name: 'AddonStart' }).press('Space');
  await page.getByRole('checkbox', { name: 'AddonEnd' }).press('Space');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.locator('.ui-code').nth(1)).toContainText('<Input.AddonStart>');
  await expect(page.locator('.ui-code').nth(1)).toContainText('<Input.AddonEnd>');
  await page.getByLabel('Search documentation').fill('board');
  await page.getByRole('option', { name: 'Board · Board', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Board', level: 1 })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Items' })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('renders generated Select, overlay, list and notification examples', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const name of ['select', 'popup', 'list', 'notification-provider']) {
    await page.goto(`${componentRoute(name)}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.frameLocator('iframe').locator('.ui-example')).toBeVisible();
  }
  await page
    .frameLocator('iframe')
    .getByRole('button', { name: /Show (toast|.*snackbar)/ })
    .click();
  await expect(
    page.frameLocator('iframe').getByText('Changes saved', { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('renders every public contract entry without a page error', async ({ page, request }) => {
  test.setTimeout(120_000);
  const response = await request.get('/reference.json');
  expect(response.ok()).toBe(true);
  const reference = (await response.json()) as {
    components: Array<{ name: string; section: string }>;
    publicApi: { components: Record<string, unknown> };
  };
  const entries = reference.components.filter(
    (entry) => reference.publicApi.components[entry.name],
  );
  expect(new Set(entries.map((entry) => entry.name)).size).toBe(49);

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const { name } of entries) {
    await page.goto(`${componentRoute(name)}`);
    await expect(page.frameLocator('iframe').locator('.ui-example')).toBeVisible();
    await expect(page.frameLocator('iframe').getByText('Loading component…')).toHaveCount(0);
    await expect(
      page.frameLocator('iframe').getByText('No live template is available for this entry.'),
    ).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('shows component-specific event and accessibility guidance', async ({ page }) => {
  for (const [name, expected] of [
    ['accordion', ['ItemTrigger', 'Enter/Space', 'aria-expanded']],
    ['input', ['Root', 'accessible name', 'AddonStart']],
    ['select', ['Label', 'HiddenSelect', 'Escape']],
    ['board', ['Root and Items', 'semantic buttons']],
    ['tooltip', ['onOpenChange', 'Escape', 'positioning']],
    ['chips', ['multiple', 'onValueChange', 'Enter']],
  ] as const) {
    await page.goto(`${componentRoute(name)}`);
    const guidance = page.getByRole('region', { name: 'Events & accessibility' });
    await expect(guidance).toBeVisible();
    for (const phrase of expected) await expect(guidance).toContainText(phrase);
  }
});

test('uses source-derived public props in code generation', async ({ page }) => {
  await page.goto('/content/shape');
  await choose(page, 'Shape', 'circle');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const builder = page.getByRole('region', { name: 'Playground' });
  await expect(builder).toContainText('--prop shape=circle');
  await expect(builder).toContainText('shape="circle"');
  await page.goto('/content/rich-icon');
  await choose(page, 'Shape', 'circle');
  await expect(page.getByRole('combobox', { name: 'Shape' })).toContainText('circle');
  await expect(page.getByRole('region', { name: 'Playground' })).toContainText(
    'Custom object values require hand-authored component code.',
  );
});

test('documents notification, image and Markdown behavior', async ({ page }) => {
  for (const name of ['toast', 'snackbar', 'notification-provider']) {
    await page.goto(`${componentRoute(name)}`);
    const guidance = page.getByRole('region', { name: 'Events & accessibility' });
    await expect(guidance).toContainText(
      name === 'notification-provider'
        ? 'createToaster'
        : name === 'toast'
          ? 'Label'
          : 'CloseTrigger',
    );
    await expect(guidance).toContainText(
      name === 'notification-provider' ? 'placement' : 'status announcement',
    );
    await page
      .frameLocator('iframe')
      .getByRole('button', { name: /Show (toast|.*snackbar)/ })
      .click();
    await expect(
      page
        .frameLocator('iframe')
        .getByText(name === 'snackbar' ? 'Your changes are ready.' : 'Changes saved', {
          exact: true,
        }),
    ).toBeVisible();
  }

  await page.goto('/content/image');
  const imageGuidance = page.getByRole('region', { name: 'Events & accessibility' });
  await expect(imageGuidance).toContainText('meaningful alt');
  await expect(imageGuidance).toContainText('onLoad and onError');
  await expect(
    page.frameLocator('iframe').getByRole('img', { name: 'Abstract colorful shapes' }),
  ).toBeVisible();
  await expect(
    page.frameLocator('iframe').locator('[data-sambl-image-status="loaded"]'),
  ).toBeVisible();

  await page.goto('/content/markdown');
  const markdownGuidance = page.getByRole('region', { name: 'Events & accessibility' });
  await expect(markdownGuidance).toContainText('Heading1–Heading5');
  await expect(markdownGuidance).toContainText('meaningful alt');
  await expect(page.frameLocator('iframe').locator('.ui-example p')).toHaveText('Project notes');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('shows public part props and generates supported part selections', async ({ page }) => {
  await page.goto('/navigation/nav-bar');
  await expect(page.getByRole('heading', { name: 'NavBar.Center' })).toBeVisible();
  await expect(
    page
      .locator('.ui-api-part')
      .filter({ hasText: 'NavBar.Center' })
      .locator('.ui-axis-values code'),
  ).toHaveText(['default', 'prominent', 'custom', 'empty']);
  await choose(page, 'Title style', 'prominent');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  let builder = page.getByRole('region', { name: 'Playground' });
  await expect(builder.locator('pre.ui-code').first()).toHaveText(
    'pnpm sambl-ui-gen code nav-bar --part-prop Center.variant=prominent',
  );
  await expect(builder).toContainText('<NavBar.Center variant="prominent">');

  await page.goto('/content/shape');
  await expect(
    page
      .locator('.ui-api-part')
      .filter({ hasText: 'Shape.Vector' })
      .locator('.ui-axis-values code'),
  ).toHaveText(['squircle', 'circle', 'rectangle']);
  await expect(page.getByRole('combobox', { name: 'Vector.shape part prop' })).toHaveCount(0);
  await choose(page, 'Shape', 'circle');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  builder = page.getByRole('region', { name: 'Playground' });
  await expect(builder.locator('pre.ui-code').first()).toHaveText(
    'pnpm sambl-ui-gen code shape --section library --prop shape=circle',
  );
  await expect(builder).toContainText('<Shape.Root shape="circle"');
  await expect(page.locator('#contract')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download generator reference' })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('documents Slider and Tabs value events with keyboard behavior', async ({ page }) => {
  await page.goto('/selection/slider');
  let guidance = page.getByRole('region', { name: 'Events & accessibility' });
  await expect(guidance).toContainText('onValueChange');
  await expect(guidance).toContainText('Arrow keys');
  await expect(guidance).toContainText('Home and End');
  const slider = page.frameLocator('iframe').getByRole('slider', { name: 'Example slider' });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuenow', '51');

  await page.goto('/navigation/tabs');
  guidance = page.getByRole('region', { name: 'Events & accessibility' });
  await expect(guidance).toContainText('onValueChange');
  await expect(guidance).toContainText('Trigger and Content');
  await expect(guidance).toContainText('Home and End');
  await expect(guidance).not.toContainText('Open state');
  const firstTab = page.frameLocator('iframe').getByRole('tab', { name: 'One' });
  await firstTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.frameLocator('iframe').getByRole('tab', { name: 'Two' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.frameLocator('iframe').getByRole('tabpanel', { name: 'Two' })).toContainText(
    'Second panel',
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('keeps selected contract values in preview and code without executing source JSX', async ({
  page,
}) => {
  await page.goto('/actions/button');
  await expect(page.locator('.ui-nav-group:not(:first-child) li a')).toHaveCount(49);
  const button = page.frameLocator('iframe').getByRole('button', { name: 'Save changes' });
  await choose(page, 'Variant', 'secondary');
  await choose(page, 'Size', '300');
  await expect(button).toHaveClass(/button__root--variant_secondary/);
  await expect(button).toHaveClass(/button__root--size_300/);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const builder = page.getByRole('region', { name: 'Playground' });
  await expect(builder).toContainText('--size 300 --set variant=secondary');
  await expect(builder).toContainText('variant="secondary"');

  await openPlayground(page, '/fields/input');
  await page.getByRole('checkbox', { name: 'AddonStart' }).press('Space');
  await page.getByRole('checkbox', { name: 'AddonEnd' }).press('Space');
  await expect(page.frameLocator('iframe').locator('.ui-example')).toContainText('$');
  await expect(page.frameLocator('iframe').locator('.ui-example')).toContainText('USD');

  await page.goto('/content/markdown');
  await choose(page, 'Tag', 'h2');
  await expect(page.frameLocator('iframe').locator('.ui-example h2')).toHaveText('Project notes');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Playground' })).toContainText(
    '<Markdown.Heading2>',
  );
  await choose(page, 'Tag', 'image');
  await page.getByLabel('Alternative text').fill('Project illustration');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(
    page.frameLocator('iframe').getByRole('img', { name: 'Project illustration' }),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
