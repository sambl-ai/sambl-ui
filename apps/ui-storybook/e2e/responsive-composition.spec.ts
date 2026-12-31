import { expect, type Locator, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

const appearance = (element: Locator) =>
  element.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      height: style.height,
      background: style.backgroundColor,
      color: style.color,
      radius: style.borderRadius,
    };
  });

test('responsive recipe axes and compound colors match scalar recipes at each breakpoint', async ({
  page,
}) => {
  await page.goto(
    '/iframe.html?id=foundations-responsive-composition--recipe-variants&viewMode=story',
  );
  const button = page.getByTestId('responsive-recipe');
  const grouped = page.getByTestId('grouped-recipe');
  for (const [width, reference] of [
    [500, 'small'],
    [700, 'medium'],
    [1400, 'large'],
  ] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() => appearance(button))
      .toEqual(await appearance(page.getByTestId(`reference-${reference}`)));
    await expect.poll(() => appearance(grouped)).toEqual(await appearance(button));
  }
  await expect(page.getByTestId('max-recipe')).toHaveCSS('min-height', '32px');
  await page.setViewportSize({ width: 500, height: 1000 });
  await expect(page.getByTestId('max-recipe')).toHaveCSS('min-height', '48px');
  await page.setViewportSize({ width: 1400, height: 1000 });
  await expect(grouped).toHaveCSS('margin-top', '33px');
  expect(await grouped.getAttribute('md')).toBeNull();
  await page.setViewportSize({ width: 700, height: 1000 });
  await page.goto(
    '/iframe.html?id=foundations-responsive-composition--recipe-variants&viewMode=story&globals=platform:apple',
  );
  await expect(page.locator('style[data-sambl-config]')).toHaveAttribute(
    'data-sambl-config',
    'apple',
  );
  await expect
    .poll(() => appearance(button))
    .toEqual(await appearance(page.getByTestId('reference-small')));
  await page.setViewportSize({ width: 800, height: 1000 });
  await expect
    .poll(() => appearance(button))
    .toEqual(await appearance(page.getByTestId('reference-medium')));
  await expectNoA11yViolations(page);
});

test('typography presets respond on both text and nested component parts', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 1000 });
  await page.goto(
    '/iframe.html?id=foundations-responsive-typography--text-and-parts&viewMode=story',
  );
  const heading = page.getByTestId('responsive-typography');
  const label = page.getByText('Responsive button label');
  await expect(heading).toHaveCSS('font-size', '16px');
  await expect(label).toHaveCSS('font-size', '16px');
  await page.setViewportSize({ width: 1000, height: 1000 });
  await expect(label).toHaveCSS('font-size', '32px');
  await expect(heading).toHaveCSS('font-weight', '600');
  await page.getByRole('button', { name: 'Open popup' }).click();
  const title = page.getByRole('heading', { name: 'Responsive popup title' });
  await expect(title).toHaveCSS(
    'font-size',
    await heading.evaluate((node) => getComputedStyle(node).fontSize),
  );
  await page.setViewportSize({ width: 500, height: 1000 });
  await expect(title).toHaveCSS('font-size', '16px');
  await expect(label).toHaveCSS('font-size', '16px');
});

test('as, asChild, grouped styles and a title preset work in an externally composed overlay', async ({
  page,
}) => {
  await page.setViewportSize({ width: 500, height: 900 });
  await page.goto('/iframe.html?id=foundations-responsive-composition--composition&viewMode=story');
  await expect(page.getByTestId('flex')).toHaveCSS('display', 'flex');
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect(page.getByTestId('flex')).toHaveCSS('display', 'grid');
  await expect(page.getByTestId('box')).toHaveCSS('padding', '28px');
  await expect(page.getByTestId('box')).toHaveCSS('margin', '33px');
  expect(await page.getByTestId('box').evaluate((node) => node.tagName)).toBe('SECTION');
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Open composed popup' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const title = dialog.getByRole('heading', { name: 'Preset title' });
  expect(await title.evaluate((node) => node.tagName)).toBe('H2');
  for (const property of ['font-size', 'font-weight', 'line-height']) {
    await expect(title).toHaveCSS(
      property,
      await page
        .getByTestId('preset-reference')
        .evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), property),
    );
  }
  await expect(page.getByTestId('preset-override')).toHaveCSS('font-size', '37px');
  await expect(dialog.getByText('Start content')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close popup' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.locator('.popup__body')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Close popup' })).toBeFocused();
  // Ark hides the background while modal focus is trapped; audit the active surface.
  await expectNoA11yViolations(page, { include: '[role="dialog"]' });
  await dialog.getByRole('button', { name: 'Close popup' }).click();
  await expect(dialog).not.toBeVisible();
});
