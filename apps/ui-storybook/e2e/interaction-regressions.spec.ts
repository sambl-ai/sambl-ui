import { expect, test } from '@playwright/test';

test('mouse-focused Input keeps its contract focus border after pointer leaves', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=primitives-input--playground&viewMode=story');
  const root = page.locator('.input__root').first();
  await expect(root).toBeVisible();
  const before = await root.evaluate((element) => getComputedStyle(element).borderTopColor);
  await root.locator('input').click();
  await page.mouse.move(0, 0);
  await expect(root).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const after = await root.evaluate((element) => getComputedStyle(element).borderTopColor);
  expect(after).not.toBe(before);
  await root.hover();
  await expect(root).toHaveCSS('border-top-color', after);
  await expect(root).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

for (const name of ['checkbox', 'radio'] as const) {
  test(`${name} stays in place when checked in the variant grid`, async ({ page }) => {
    await page.goto(`/iframe.html?id=primitives-${name}--all-variants&viewMode=story`);
    const control = page.locator(`[data-variant] .${name}__root`).first();
    await expect(control).toBeVisible();
    const before = await control.boundingBox();
    if (!before) throw new Error(`${name} control has no bounds`);
    await control.click();
    await expect(control).toHaveAttribute('data-state', 'checked');
    const after = await control.boundingBox();
    if (!after) throw new Error(`${name} control disappeared after checking`);
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
    expect(after.width).toBe(before.width);
    expect(after.height).toBe(before.height);
  });
}

test('Snackbar close trigger removes the notification without a delayed exit', async ({ page }) => {
  await page.goto(
    '/iframe.html?id=components-content-and-notifications--toast-and-snackbar&viewMode=story',
  );
  await page.getByRole('button', { name: 'Show snackbar', exact: true }).click();
  const snackbar = page.locator('.snackbar__root');
  await expect(snackbar).toBeVisible();
  await snackbar.getByRole('button', { name: 'Close snackbar' }).click();
  await expect(snackbar).toBeHidden({ timeout: 150 });
});

test('Loader uses transparent Tone samples and contextual On Tone sample backgrounds', async ({
  page,
}) => {
  await page.goto('/iframe.html?id=primitives-loader--all-variants&viewMode=story');
  const sample = page.locator('[data-variant*="Variant: on-tone"]').first();
  await expect(sample).toBeVisible();
  const root = sample.locator('.loader__root');
  const svg = root.locator('.loader__indicator svg');
  await expect(svg.locator('circle')).toHaveAttribute('stroke-dasharray', '25 75');
  await expect(svg).toHaveCSS('stroke-width', '4px');
  await expect(svg).toHaveCSS('animation-name', 'samblSpin');
  for (const variant of ['Tone', 'On Tone']) {
    for (const tone of [
      'Brand',
      'Brand Extra',
      'Neutral',
      'Absinthe',
      'Prosecco',
      'Negroni',
      'Curacao',
    ]) {
      const caseRoot = page.locator(
        `[data-variant="Tone: ${tone.toLowerCase().replaceAll(' ', '-')} · Variant: ${variant.toLowerCase().replaceAll(' ', '-')}"]`,
      );
      const box = caseRoot.locator('[data-loader-sample-background]');
      if (variant === 'Tone') {
        await expect(box).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        continue;
      }
      await expect(box).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      const token = `--colors-core-palette-${tone.toLowerCase().replaceAll(' ', '-')}-600`;
      const expected = await box.evaluate((element, variable) => {
        const probe = document.createElement('span');
        probe.style.backgroundColor = `var(${variable})`;
        element.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      }, token);
      await expect(box).toHaveCSS('background-color', expected);
      await expect(box.locator('.loader__root')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    }
  }
});

test('Loader keeps a four pixel stroke and unclipped geometry across sizes', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-loader--stroke-sizes&viewMode=story');
  const loaders = page.locator('.loader__root');
  await expect(loaders).toHaveCount(4);
  for (const [index, size] of [12, 16, 28, 48].entries()) {
    const loader = loaders.nth(index);
    await expect(loader).toBeVisible();
    for (const slot of ['track', 'indicator']) {
      const svg = loader.locator(`.loader__${slot} > svg`);
      await expect(svg).toHaveCSS('width', `${size}px`);
      await expect(svg).toHaveCSS('height', `${size}px`);
      const circle = svg.locator('circle');
      await expect(circle).toHaveCSS('stroke-width', '4px');
      await expect(circle).toHaveCSS('vector-effect', 'non-scaling-stroke');
      const bounds = await circle.evaluate((element: SVGCircleElement) => {
        const box = element.getBBox();
        const matrix = element.getCTM();
        return { x: box.x, width: box.width, scale: matrix ? Math.hypot(matrix.a, matrix.b) : 0 };
      });
      expect(bounds.x).toBeCloseTo(2, 1);
      expect(bounds.width).toBeCloseTo(size - 4, 1);
      expect(bounds.scale).toBeCloseTo(1, 3);
    }
  }
});

for (const name of ['options', 'textarea-example'] as const) {
  test(`${name} counter follows the native value and stays at the footer end`, async ({ page }) => {
    await page.goto(`/iframe.html?id=compositions-field--${name}&viewMode=story`);
    const field = page.locator('[data-sambl-root="shared-field-shell"]').first();
    const input = field.getByRole('textbox');
    const counter = field.getByRole('status');
    await expect(counter).toBeVisible();
    await input.fill('Updated value');
    await expect(counter).toHaveAttribute('aria-label', /13 of \d+ characters/);
    const [fieldBox, counterBox] = await Promise.all([field.boundingBox(), counter.boundingBox()]);
    if (!fieldBox || !counterBox) throw new Error('Field or character count is not visible');
    expect(counterBox.x + counterBox.width).toBeCloseTo(fieldBox.x + fieldBox.width, 0);
  });
}

test('RichIcon keeps its outline outside the content mask', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-rich-icon--custom-stroke&viewMode=story');
  const root = page.locator('[data-sambl-root="rich-icon"]');
  await expect(root).toHaveCSS('mask-image', 'none');
  await expect(root).toHaveCSS('overflow', 'visible');
  await expect(page.getByTestId('custom-stroke')).toHaveCSS('mask-image', 'none');
  await expect(page.getByTestId('custom-stroke')).toHaveCSS('overflow', 'visible');
  await expect(root.locator('[data-sambl-rich-icon-surface]')).not.toHaveCSS('mask-image', 'none');
});
