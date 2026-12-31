import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

test('token styles load automatically and apply on root and nested parts', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-style-props--tokens-and-raw-css&viewMode=story');
  const button = page.getByTestId('token-button');
  await expect(button).toHaveCSS('margin-block-start', '12px');
  await expect(button).toHaveCSS('width', '240px');
  await expect(button.getByText('12px top margin')).toHaveCSS('padding-inline-start', '20px');
  await expect(page.getByTestId('styled-element')).toHaveCSS('gap', '12px');
  expect(await button.getAttribute('marginBlockStart')).toBeNull();
  await expectNoA11yViolations(page);
});

test('responsive style props honor platform-specific min widths and later breakpoint overrides', async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await page.goto(
    '/iframe.html?id=foundations-style-props--responsive&viewMode=story&globals=platform:web',
  );
  const element = page.getByTestId('responsive-element');
  await expect(element).toHaveCSS('padding-top', '28px');
  await page.goto(
    '/iframe.html?id=foundations-style-props--responsive&viewMode=story&globals=platform:apple',
  );
  await expect(page.locator('style[data-sambl-config]')).toHaveCount(1);
  await expect(page.locator('style[data-sambl-config]')).toHaveAttribute(
    'data-sambl-config',
    'apple',
  );
  await expect(element).toHaveCSS('padding-top', '12px');
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(element).toHaveCSS('padding-top', '28px');
  await page.setViewportSize({ width: 1400, height: 800 });
  await expect(element).toHaveCSS('padding-top', '20px');
});

test('Typography preset applies all semantic typography properties', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-style-props--tokens-and-raw-css&viewMode=story');
  const text = page.getByText('Token spacing and explicit CSS');
  await expect(text).toHaveCSS('font-size', '16px');
  await expect(text).toHaveCSS('font-weight', '600');
  await expect(text).toHaveCSS('font-family', /Geist/);
});
