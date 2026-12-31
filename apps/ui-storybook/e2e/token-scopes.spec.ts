import { createHash } from 'node:crypto';
import { expect, type Locator, test } from '@playwright/test';

const appearance = (sample: Locator) =>
  sample.evaluate((root) => {
    const preset = root.querySelector('[data-token-sample="preset"]');
    const recipe = root.querySelector('[data-token-sample="recipe"]');
    if (!preset || !recipe) throw new Error('Token sample is incomplete');
    const rootStyle = getComputedStyle(root);
    const presetStyle = getComputedStyle(preset);
    const recipeStyle = getComputedStyle(recipe);
    return {
      background: rootStyle.backgroundColor,
      color: rootStyle.color,
      preset: {
        family: presetStyle.fontFamily,
        size: presetStyle.fontSize,
        weight: presetStyle.fontWeight,
        lineHeight: presetStyle.lineHeight,
        letterSpacing: presetStyle.letterSpacing,
      },
      recipe: {
        family: recipeStyle.fontFamily,
        size: recipeStyle.fontSize,
        weight: recipeStyle.fontWeight,
        lineHeight: recipeStyle.lineHeight,
        letterSpacing: recipeStyle.letterSpacing,
        paddingStart: recipeStyle.paddingBlockStart,
        paddingEnd: recipeStyle.paddingBlockEnd,
      },
    };
  });

test('nested themes match document tokens in each independently loaded platform', async ({
  page,
}) => {
  const fontSizes = new Set<string>();
  const paddings = new Set<string>();
  const platformTypography = new Set<string>();
  for (const platform of ['web', 'apple', 'android']) {
    await page.goto(
      `/iframe.html?id=foundations-token-scopes--nested-collections&viewMode=story&globals=platform:${platform}`,
    );
    const reference = page.getByTestId('document-reference');
    await expect(reference).toBeVisible();
    await expect(page.locator('style[data-sambl-config]')).toHaveCount(1);
    await expect(page.locator('style[data-sambl-config]')).toHaveAttribute(
      'data-sambl-config',
      platform,
    );
    for (const width of [500, 820, 1100, 1400]) {
      await page.setViewportSize({ width, height: 1000 });
      const themeColors = new Set<string>();
      for (const theme of ['light', 'dark']) {
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
        }, theme);
        const expected = await appearance(reference);
        for (const id of [theme, `${theme}-return`]) {
          await expect
            .poll(() => appearance(page.getByTestId(id)), {
              message: `${id} at ${width}px on ${platform}`,
            })
            .toEqual(expected);
        }
        fontSizes.add(expected.preset.size);
        paddings.add(expected.recipe.paddingEnd);
        themeColors.add(expected.color);
        if (width === 820) platformTypography.add(JSON.stringify(expected.preset));
      }
      expect(themeColors.size).toBe(2);
    }
  }
  expect(fontSizes.size).toBeGreaterThan(1);
  expect(paddings.size).toBeGreaterThan(1);
  expect(platformTypography.size).toBeGreaterThan(1);
});

test('toolbar platform switching replaces CSS without accumulating platform sheets', async ({
  page,
}) => {
  const requestedPlatforms: string[] = [];
  page.on('request', (request) => {
    // Storybook's Vite server resolves these workspace data modules without prebundling.
    const match = new URL(request.url()).pathname.match(
      /\/ui-config\/dist\/platforms\/([^/]+)\/index\.js$/,
    );
    if (match?.[1]) requestedPlatforms.push(match[1]);
  });
  await page.goto(
    '/?path=/story/foundations-responsive-composition--recipe-variants&globals=platform:web',
  );
  const canvas = page.frameLocator('#storybook-preview-iframe');
  const button = canvas.getByTestId('responsive-recipe');
  await expect(button).toBeVisible();
  expect([...new Set(requestedPlatforms)]).toEqual(['web']);
  const styles = canvas.locator('style[data-precedence^="sambl-"], style[data-sambl-runtime]');
  const snapshot = async () => {
    const entries = await styles.evaluateAll((elements) =>
      elements.map((element) => ({
        id: element.getAttribute('data-href'),
        css: element.textContent ?? '',
      })),
    );
    return entries
      .map(({ id, css }) => ({ id, hash: createHash('sha256').update(css).digest('hex') }))
      .sort((left, right) => String(left.id).localeCompare(String(right.id)));
  };
  const initial = await snapshot();
  expect(initial.length).toBeGreaterThan(2);
  const snapshots = new Map([['web', initial]]);
  let previous = 'web';
  for (const platform of ['apple', 'android', 'web', 'apple', 'web']) {
    const requestCount = requestedPlatforms.length;
    await page
      .getByRole('button', { name: `Token collection platform ${previous}`, exact: true })
      .click();
    await page.getByRole('option', { name: platform, exact: true }).click();
    await expect(canvas.locator('style[data-sambl-config]')).toHaveCount(1);
    await expect(canvas.locator('style[data-sambl-config]')).toHaveAttribute(
      'data-sambl-config',
      platform,
    );
    await expect(canvas.locator('style[data-sambl-reset]')).toHaveCount(1);
    await expect(button).toBeVisible();
    expect(requestedPlatforms).toContain(platform);
    expect(requestedPlatforms.slice(requestCount).every((mode) => mode === platform)).toBe(true);
    await expect(styles).toHaveCount(initial.length);
    const expected = snapshots.get(platform);
    if (expected) await expect.poll(snapshot).toEqual(expected);
    else snapshots.set(platform, await snapshot());
    previous = platform;
  }
  expect(snapshots.get('apple')).not.toEqual(initial);
});
