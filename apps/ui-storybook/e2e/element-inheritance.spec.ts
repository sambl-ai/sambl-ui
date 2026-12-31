import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

test('Board extensions keep the surface and honor derived then explicit responsive styles', async ({
  page,
}) => {
  await page.setViewportSize({ width: 500, height: 1000 });
  await page.goto(
    '/iframe.html?id=foundations-element-inheritance--board-styles&viewMode=story&globals=platform:web',
  );
  const original = page.getByTestId('original-board');
  const derived = page.getByTestId('derived-board');
  const extended = page.getByTestId('extended-board');
  const scalar = page.getByTestId('scalar-board');
  await expect(derived).toHaveCSS('padding-top', '16px');
  await expect(extended).toHaveCSS('padding-top', '24px');
  await expect(scalar).toHaveCSS('padding-top', '20px');
  await expect(extended).toHaveCSS('border-radius', '12px');
  await expect(derived).toHaveJSProperty('tagName', 'SECTION');
  await expect(original).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(derived).toHaveCSS(
    'background-color',
    await original.evaluate((node) => getComputedStyle(node).backgroundColor),
  );
  expect((await extended.getAttribute('class'))?.match(/sambl-style-/g)).toHaveLength(1);
  await page.setViewportSize({ width: 800, height: 1000 });
  await expect(extended).toHaveCSS('padding-top', '40px');
  await expect(scalar).toHaveCSS('padding-top', '20px');
  await expectNoA11yViolations(page);
});

test('Tappable extensions retain keyboard, disabled and slotted behavior', async ({ page }) => {
  await page.goto(
    '/iframe.html?id=foundations-element-inheritance--tappable-behavior&viewMode=story',
  );
  const action = page.getByRole('button', { name: 'Keyboard action' });
  await expect(action).toHaveAttribute('type', 'button');
  await expect(action).toHaveCSS('padding-top', '16px');
  await action.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText('Activated 2 times');
  await expect(page.getByRole('button', { name: 'Disabled action' })).toBeDisabled();
  const disabledLink = page.getByRole('link', { name: 'Disabled link' });
  await expect(disabledLink).toHaveAttribute('aria-disabled', 'true');
  await disabledLink.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Activated 2 times');
  const slotted = page.getByRole('button', { name: 'Slotted action' });
  await expect(slotted).toHaveCSS('padding-top', '20px');
  await slotted.click();
  await expect(page.getByRole('status')).toHaveText('Activated 3 times');
  await expectNoA11yViolations(page);
});
