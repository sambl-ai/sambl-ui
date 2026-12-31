import { expect, test } from '@playwright/test';

test('RichIcon does not add a default stroke to any size or shape', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-rich-icon--all-variants&viewMode=story');
  const roots = page.locator('[data-sambl-root="rich-icon"]');
  await expect(roots.first()).toBeVisible();
  const strokes = await roots.evaluateAll((elements) =>
    elements.map((root) => ({
      root: getComputedStyle(root).stroke,
      graphic: Array.from(root.querySelectorAll('svg path')).map(
        (path) => getComputedStyle(path).stroke,
      ),
      outlineCount: root.querySelectorAll('[data-sambl-rich-icon-stroke]').length,
    })),
  );
  expect(strokes.length).toBeGreaterThan(1);
  for (const stroke of strokes) {
    expect(stroke.root).toBe('none');
    expect(stroke.graphic.length).toBeGreaterThan(0);
    expect(stroke.graphic.every((value) => value === 'none')).toBe(true);
    expect(stroke.outlineCount).toBe(0);
  }
});

test('RichIcon explicit outline does not leak its stroke to the inner icon', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-rich-icon--custom-stroke&viewMode=story');
  const outline = page.getByTestId('custom-stroke').locator('path');
  await expect(outline).toHaveCSS('stroke', 'rgb(0, 0, 0)');
  await expect(outline).toHaveCSS('stroke-width', '4px');
  await expect(outline).toHaveCSS('stroke-dasharray', 'none');
  await expect(page.getByTestId('graphic').locator('path')).toHaveCSS('stroke', 'none');
  await expect(page.locator('[data-sambl-root="rich-icon"]')).toHaveCSS('stroke', 'none');
});

test('custom shapes share mask geometry and keep outline width at every size', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-rich-icon--custom-shapes&viewMode=story');
  const outlines = page.getByTestId('scaled-outline');
  await expect(outlines).toHaveCount(3);
  for (const outline of await outlines.all()) {
    await expect(outline.locator('path')).toHaveCSS('stroke-width', '2px');
    await expect(outline.locator('path')).toHaveCSS('vector-effect', 'non-scaling-stroke');
    await expect(outline.locator('path')).toHaveCSS('stroke-dasharray', 'none');
  }
  const custom = page.locator('[data-sambl-shape="custom"]');
  await expect(custom).toHaveCount(6);
  const mask = await custom
    .first()
    .evaluate((root) => getComputedStyle(root).getPropertyValue('--sambl-rich-icon-mask'));
  const path = await custom.first().locator('[data-sambl-rich-icon-stroke] path').getAttribute('d');
  expect(decodeURIComponent(mask)).toContain(`d="${path}"`);
  for (const icon of await custom.locator('.rich-icon__icon svg path').all())
    await expect(icon).toHaveCSS('stroke', 'none');
});
