import { expect, test } from '@playwright/test';

test('server CSS styles the document before JavaScript and is retired after hydration', async ({
  browser,
}) => {
  const css = async (page: import('@playwright/test').Page) =>
    page.locator('.ui-topbar').evaluate((header) => {
      const style = getComputedStyle(header);
      return {
        display: style.display,
        height: header.getBoundingClientRect().height,
        paddingInline: style.paddingInline,
        backgroundColor: style.backgroundColor,
      };
    });
  const url = `http://127.0.0.1:${process.env.SAMBL_UI_REFERENCE_PORT ?? '6029'}/actions/button`;
  const staticContext = await browser.newContext({ javaScriptEnabled: false });
  try {
    const staticPage = await staticContext.newPage();
    await staticPage.goto(url);
    await expect(staticPage.getByRole('heading', { name: 'Button', level: 1 })).toBeVisible();
    expect(await staticPage.locator('style[data-sambl-ssr-static]').count()).toBeGreaterThan(0);
    const before = await css(staticPage);
    expect(before.display).not.toBe('block');
    const liveContext = await browser.newContext();
    try {
      const livePage = await liveContext.newPage();
      await livePage.goto(url);
      await expect(livePage.getByRole('heading', { name: 'Button', level: 1 })).toBeVisible();
      await expect(livePage.locator('style[data-sambl-ssr-static]')).toHaveCount(0);
      const after = await css(livePage);
      expect(after).toEqual(before);
      await expect(livePage.locator('style[data-sambl-managed]')).not.toHaveCount(0);
    } finally {
      await liveContext.close();
    }
  } finally {
    await staticContext.close();
  }
});

test('static HTML includes content and metadata before JavaScript runs', async ({ request }) => {
  for (const path of [
    '/actions/no-such-component',
    '/actions/foo.bar',
    '/actions/no-such-component.html',
  ]) {
    const missing = await request.get(path);
    expect(missing.status()).toBe(404);
    expect(await missing.text()).toContain('content="noindex"');
  }
  for (const [path, target] of [
    ['/actions/button/', '/actions/button'],
    ['/actions/button.html', '/actions/button'],
    ['/index.html', '/'],
  ]) {
    const redirect = await request.get(path, { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    expect(redirect.headers().location).toBe(target);
    expect((await request.get(path)).status()).toBe(200);
  }
  expect((await request.head('/actions/button')).status()).toBe(200);
  expect((await request.head('/actions/foo.bar')).status()).toBe(404);
  for (const path of ['/preview', '/preview.html']) {
    const preview = await request.get(path);
    expect(preview.status()).toBe(200);
    expect(await preview.text()).toContain('<title>Sambl UI preview</title>');
  }
  for (const [path, title] of [
    ['/', 'What is Sambl UI?'],
    ['/actions', 'Actions'],
    ['/actions/button', 'Button'],
    ['/get-started/installation', 'Installation'],
  ]) {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<title>${title} · Sambl UI Docs</title>`);
    expect(html).toContain('name="description"');
    expect(html).toContain(`data-path="${path}"`);
    expect(html).toMatch(/<h1[^>]*>/);
    expect(html).not.toContain('Loading Sambl UI');
    expect(html).toContain('data-sambl-ssr-static');
    expect(html.match(/data-sambl-runtime=/g)?.length).toBe(
      new Set(html.match(/<style data-sambl-ssr-static=""[^>]*>[\s\S]*?<\/style>/g)).size,
    );
    if (path === '/actions/button') expect(html).toContain('id="Button.Root.size"');
  }
});

test('router navigation preserves the document and the preview has its own loading boundary', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.evaluate(() => (document.documentElement.dataset.firstDocument = 'yes'));
  await page
    .getByRole('navigation', { name: 'Component reference' })
    .getByRole('link', { name: 'Button', exact: true })
    .click();
  await expect(page).toHaveURL(/\/actions\/button$/);
  await expect(page.locator('html')).toHaveAttribute('data-first-document', 'yes');
  const frame = page.frameLocator('iframe[title="Live component"]');
  await expect(frame.getByRole('button', { name: 'Save changes' })).toBeVisible();
  await expect(frame.locator('.docs-boot')).toHaveCount(0);
  await expect(frame.locator('.preview-busy')).toBeHidden();
  await expect(frame.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  expect(errors).toEqual([]);
});

test('framework image examples keep the frontend image pipeline explicit', async ({ page }) => {
  await page.goto('/content/image');
  const main = page.getByRole('main');
  await expect(main).toContainText('next/image');
  await expect(main).toContainText('asChild');
  await expect(main).toContainText('TanStack Start with Vite');
});

test('a slow reference request keeps static content readable until the controls can respond', async ({
  page,
}) => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/reference.json', async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto('/fields/inline-input', { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('InlineInput');
    await expect(page.locator('.ui-playground-grid')).toHaveAttribute('inert', '');
    await expect(page.getByLabel('Search documentation')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Copy page', exact: true })).toBeDisabled();
    await expect(page.locator('.ui-api-name button').first()).toBeDisabled();
    await expect(page.locator('.ui-nav-toggle')).toBeDisabled();
  } finally {
    release?.();
  }
  await expect(page.getByLabel('Search documentation')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Copy page', exact: true })).toBeEnabled();
  await expect(page.locator('.ui-api-name button').first()).toBeEnabled();
  await expect(page.locator('.ui-nav-toggle')).toBeEnabled();
  const trigger = page.getByRole('combobox', { name: 'Example' });
  await trigger.click();
  await expect(page.getByRole('option', { name: 'Unit render props' })).toBeVisible();
});
