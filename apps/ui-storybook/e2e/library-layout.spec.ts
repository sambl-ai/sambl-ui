import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

const story = (name: string, variant: 'playground' | 'all-variants' = 'playground') => {
  const group = name === 'skeleton' ? 'primitives' : 'compositions';
  return `/iframe.html?id=${group}-${name}--${variant}&viewMode=story&globals=theme:light;platform:web`;
};

test('Shape keeps the three shape masks on 80px surfaces', async ({ page }) => {
  await page.goto(story('shape', 'all-variants'));
  const cases = page.locator('[data-variant]');
  await expect(cases).toHaveCount(3);
  const masks: string[] = [];
  for (const shape of ['Squircle', 'Circle', 'Rectangle']) {
    const root = cases
      .filter({ has: page.locator(`[data-sambl-shape="${shape.toLowerCase()}"]`) })
      .locator('.shape__root');
    await expect(root).toHaveCSS('width', '80px');
    await expect(root).toHaveCSS('height', '80px');
    const vector = root.locator('.shape__vector');
    await expect(vector).toHaveCSS('mask-image', /url\(/);
    masks.push(await vector.evaluate((element) => getComputedStyle(element).maskImage));
  }
  expect(new Set(masks).size).toBe(3);
});

test('Board follows the 320px source frame with linked padding and radius', async ({ page }) => {
  await page.goto(story('board'));
  const board = page.locator('.board__root');
  await expect(board).toHaveCSS('width', '320px');
  await expect(board).toHaveCSS('padding', '16px');
  await expect(board).toHaveCSS('border-radius', '20px');
  await expect(board.locator('.board__items')).toHaveCSS('width', '288px');
});

test('Image renders all five source aspect sizes and removes loaded fallback', async ({ page }) => {
  await page.goto(story('image', 'all-variants'));
  const cases = page.locator('[data-variant]');
  const expected = [
    ['1:1', 180, 180],
    ['2:3', 180, 270],
    ['3:2', 270, 180],
    ['16:9', 320, 180],
    ['Custom', 240, 180],
  ] as const;
  await expect(cases).toHaveCount(expected.length);
  for (const [ratio, width, height] of expected) {
    const imageCase = cases.filter({ hasText: `Aspect Ratio: ${ratio}` });
    const root = imageCase.locator('.image__root');
    await expect(root).toHaveCSS('width', `${width}px`);
    await expect(root).toHaveCSS('height', `${height}px`);
    const image = root.getByRole('img', { name: 'Abstract colorful shapes' });
    await expect(image).toBeVisible();
    await expect
      .poll(() =>
        image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0),
      )
      .toBe(true);
    await expect(root).toHaveAttribute('data-sambl-image-status', 'loaded');
    await expect(root.getByText('Loading image')).toHaveCount(0);
  }
});

test('Skeleton uses the source frame, pulse, and reduced-motion fallback', async ({ page }) => {
  await page.goto(story('skeleton'));
  const root = page.getByRole('status', { name: 'Loading' });
  const surface = root.locator('.skeleton__surface');
  await expect(root).toHaveCSS('width', '120px');
  await expect(root).toHaveCSS('height', '40px');
  await expect(surface).toHaveCSS('animation-name', 'samblSkeletonPulse');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(surface).toHaveCSS('animation-name', 'none');
});

test('Fullscreen preserves viewport geometry, dialog semantics and Escape dismissal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(story('fullscreen'));
  const dialog = page.getByRole('dialog', { name: 'Title' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('width', '390px');
  await expect(dialog).toHaveCSS('height', '844px');
  await expect(page.locator('.fullscreen__positioner')).toHaveCSS('width', '390px');
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Close fullscreen' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Open fullscreen' }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
