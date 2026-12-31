import { expect, test } from '@playwright/test';

for (const [kind, trigger, title] of [
  ['modal', 'Open modal', 'Confirm action'],
  ['popup', 'Open popup', 'Dialog title'],
  ['fullscreen', 'Open fullscreen', 'Title'],
] as const) {
  test(`${kind} keeps its composed header and an intact close icon`, async ({ page }) => {
    await page.goto(`/iframe.html?id=compositions-${kind}--playground&viewMode=story`);
    if (kind !== 'fullscreen') await page.getByRole('button', { name: trigger }).click();
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog).toBeVisible();
    const header = dialog.locator(`.${kind}__header`);
    await expect(header.locator('.nav-bar__root')).toHaveCount(kind === 'modal' ? 0 : 1);
    const close = header.getByRole('button', { name: `Close ${kind}` });
    const icon = close.locator('svg, img');
    await expect(icon).toHaveCSS('width', '16px');
    await expect(icon).toHaveCSS('height', '16px');
    await expect
      .poll(async () => {
        const [headerBox, closeBox] = await Promise.all([
          header.boundingBox(),
          close.boundingBox(),
        ]);
        if (!headerBox || !closeBox) return Number.POSITIVE_INFINITY;
        return headerBox.x + headerBox.width - closeBox.x - closeBox.width;
      })
      .toBeLessThanOrEqual(24);
    await expect(dialog.locator(`.${kind}__status, .${kind}__bottom`)).toHaveCount(0);
  });
}

test('Loader rotates its 28px token-width arc around the track center', async ({ page }) => {
  await page.goto('/iframe.html?id=primitives-loader--playground&viewMode=story');
  const loader = page.getByRole('status', { name: 'Loading' });
  const track = loader.locator('.loader__track');
  const arc = loader.locator('.loader__indicator > svg');
  for (const layer of [track, arc]) {
    await expect(layer).toHaveCSS('width', '28px');
    await expect(layer).toHaveCSS('height', '28px');
  }
  const [trackBox, arcBox] = await Promise.all([track.boundingBox(), arc.boundingBox()]);
  if (!trackBox || !arcBox) throw new Error('Loader track or arc is not visible');
  expect(arcBox.x + arcBox.width / 2).toBeCloseTo(trackBox.x + trackBox.width / 2, 1);
  expect(arcBox.y + arcBox.height / 2).toBeCloseTo(trackBox.y + trackBox.height / 2, 1);
  await expect(arc.locator('circle')).toHaveAttribute('stroke-dasharray', '25 75');
  await expect(arc).toHaveCSS('stroke-width', '4px');
  await expect(arc).toHaveCSS('animation-name', 'samblSpin');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(arc).toHaveCSS('animation-name', 'none');
});
