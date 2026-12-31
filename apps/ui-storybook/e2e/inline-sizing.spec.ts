import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('InlineInput follows the active size after viewport changes', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-inline-input--scaling&viewMode=story');
  const field = page.getByRole('textbox', { name: 'Project name' });
  await field.fill('An editable project name with a very long description. '.repeat(4));
  for (const [width, scale] of [
    [500, 0.5],
    [700, 0.7],
    [1400, 1],
    [500, 0.5],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        field.evaluate((element) => {
          const root = element.parentElement;
          if (!root) throw Error('Missing inline field');
          return (
            Number.parseFloat(getComputedStyle(element).fontSize) /
            Number.parseFloat(getComputedStyle(root).fontSize)
          );
        }),
      )
      .toBeCloseTo(scale);
  }
  const { violations } = await new AxeBuilder({ page })
    .include('[data-sambl-inline-field]')
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});
