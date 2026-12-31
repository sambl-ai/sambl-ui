import { expect, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

const story = '/iframe.html?id=primitives-button--playground&viewMode=story';

async function colors(button: import('@playwright/test').Locator) {
  return button.evaluate((element) => ({
    background: getComputedStyle(element).backgroundColor,
    foreground: getComputedStyle(element.querySelector('.button__content') ?? element).color,
  }));
}

test('default Button keeps its contract colors and accessible interaction states', async ({
  page,
}) => {
  await page.goto(story);
  const button = page.locator('[data-sambl-root="button"]');
  await expect(button).toBeVisible();
  await expect(button).toHaveClass(/button__root--size_700/);
  await expect(button).toHaveClass(/button__root--variant_primary/);
  await expect(button).toHaveClass(/button__root--intent_brand/);

  expect(await colors(button)).toEqual({
    background: 'rgb(226, 74, 60)',
    foreground: 'rgb(0, 0, 0)',
  });
  await expectNoA11yViolations(page);

  await button.hover();
  expect(await colors(button)).toEqual({
    background: 'rgb(253, 84, 68)',
    foreground: 'rgb(0, 0, 0)',
  });
  await expectNoA11yViolations(page);

  await page.mouse.down();
  expect(await colors(button)).toEqual({
    background: 'rgb(209, 68, 55)',
    foreground: 'rgb(0, 0, 0)',
  });
  await expectNoA11yViolations(page);
  await page.mouse.up();

  await page.reload();
  await expect(button).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await expect(button.locator('.button__focus-ring')).toHaveCSS('opacity', '1');
  await expect(button.locator('.button__focus-ring')).toHaveCSS('border-top-width', '2px');
  await expectNoA11yViolations(page);

  await button.evaluate((element: HTMLButtonElement) => {
    element.disabled = true;
  });
  await expect(button).toBeDisabled();
  await expect(button).toHaveCSS(
    'background-color',
    'color(srgb 0.447059 0.45098 0.454902 / 0.12)',
  );
  await expectNoA11yViolations(page);
});
