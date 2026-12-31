import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose } from './choose';

test('selected radio has a centered, token-scaled dot at every size', async ({ page }) => {
  await page.goto('/selection/radio');
  const frame = page.frameLocator('iframe');
  const radio = frame.getByRole('radio', { name: 'Yearly' });
  const marker = frame.locator('svg.radio__icon');

  for (const [size, control, box, dot] of [
    ['400', 16, 12, 7],
    ['500', 24, 16, 16 * (7 / 12)],
    ['600', 32, 24, 14],
  ] as const) {
    await choose(page, 'Size', size);
    await radio.press('Space');
    await expect(radio).toBeChecked();
    await expect(marker).toHaveCount(1);
    await expect(marker).toHaveAttribute('aria-hidden', 'true');
    const geometry = await marker.evaluate((element) => {
      const circle = element.querySelector('circle');
      if (!circle || !element.parentElement) throw new Error('Missing Radio SVG circle or host');
      const box = element.getBoundingClientRect();
      const control = element.parentElement.getBoundingClientRect();
      const dot = circle.getBoundingClientRect();
      return {
        control: control.width,
        box: box.width,
        height: box.height,
        dot: dot.width,
        dotHeight: dot.height,
        dx: dot.x + dot.width / 2 - control.x - control.width / 2,
        dy: dot.y + dot.height / 2 - control.y - control.height / 2,
        color: getComputedStyle(element).color,
        fill: getComputedStyle(circle).fill,
        after: getComputedStyle(element, '::after').content,
      };
    });
    expect(geometry).toMatchObject({ control, box, height: box, after: 'none' });
    expect(geometry.dx).toBeCloseTo(0, 2);
    expect(geometry.dy).toBeCloseTo(0, 2);
    expect(geometry.dot).toBeCloseTo(dot, 1);
    expect(geometry.dotHeight).toBeCloseTo(dot, 1);
    expect(geometry.fill).toBe(geometry.color);
    expect(geometry.fill).not.toBe('rgba(0, 0, 0, 0)');
  }

  await choose(page, 'Example', 'Custom indicator');
  const custom = frame.locator('svg.radio__icon');
  await expect(custom).toHaveCount(1);
  await expect(custom.locator('svg, circle')).toHaveCount(0);
  await expect(custom.locator('path').first()).toBeVisible();
  for (const [size, box] of [
    ['400', '12px'],
    ['600', '24px'],
  ] as const) {
    await choose(page, 'Size', size);
    await expect(custom).toHaveCSS('width', box);
    await expect(custom).toHaveCSS('height', box);
  }
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
});
