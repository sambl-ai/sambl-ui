import { expect, type Locator, test } from '@playwright/test';

const expectCenteredGraphic = async (root: Locator): Promise<void> => {
  const icon = root.locator('.rich-icon__root');
  const graphic = icon.locator('.rich-icon__icon');
  const iconBox = await icon.boundingBox();
  const graphicBox = await graphic.boundingBox();
  if (!iconBox || !graphicBox) throw new Error('Notification icon not visible');
  expect(graphicBox.x + graphicBox.width / 2).toBeCloseTo(iconBox.x + iconBox.width / 2, 0);
  expect(graphicBox.y + graphicBox.height / 2).toBeCloseTo(iconBox.y + iconBox.height / 2, 0);
};

// Figma Toast 1978:7154 and neutral Snackbar 1998:7060.
test('notifications retain source typography, geometry and centered masked icons', async ({
  page,
}, testInfo) => {
  await page.goto(
    '/iframe.html?id=components-content-and-notifications--toast-and-snackbar&viewMode=story',
  );
  await page.getByRole('button', { name: 'Show toast', exact: true }).click();
  const toast = page.locator('.toast__root');
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS('height', '50px');
  await expect(toast).toHaveCSS('border-radius', '16px');
  await expect(toast.locator('.toast__label')).toHaveCSS('font-size', '16px');
  await expect(toast.locator('.toast__label')).toHaveCSS('line-height', '18px');
  await expect(toast.locator('.toast__icon.rich-icon__root')).toHaveCSS('width', '40px');
  await expect(toast.locator('.toast__label + .toast__compensation')).toHaveCSS('width', '4px');
  await expectCenteredGraphic(toast);
  await toast.screenshot({ path: testInfo.outputPath('figma-toast.png') });

  await page.getByRole('button', { name: 'Show snackbar', exact: true }).click();
  const snackbar = page.locator('.snackbar__root');
  await expect(snackbar).toBeVisible();
  await expect(snackbar).toHaveCSS('width', '328px');
  await expect(snackbar).toHaveCSS('border-radius', '12px');
  await expect(snackbar.locator('.snackbar__content')).toHaveCSS('min-height', '64px');
  await expect(snackbar.locator('.snackbar__text-list')).toHaveCSS('gap', '2px');
  await expect(snackbar.locator('.snackbar__title')).toHaveCSS('font-size', '18px');
  await expect(snackbar.locator('.snackbar__title')).toHaveCSS('line-height', '22px');
  await expect(snackbar.locator('.snackbar__description')).toHaveCSS('font-size', '14px');
  await expect(snackbar.locator('.snackbar__description')).toHaveCSS('line-height', '16px');
  await expect(snackbar.locator('.rich-icon__root')).toHaveCSS('width', '56px');
  await expect(snackbar.locator('.snackbar__content > .rich-icon__root')).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  await expectCenteredGraphic(snackbar);
  await snackbar.screenshot({ path: testInfo.outputPath('figma-snackbar.png') });
  await snackbar.getByRole('button', { name: 'Close snackbar' }).click();
  await expect(snackbar).toBeHidden();
});
